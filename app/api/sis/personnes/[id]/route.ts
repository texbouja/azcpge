/**
 * **Corriger une personne — la dette que 0.02 laisse.**
 *
 * 0.02 sait créer et pousser, pas corriger : une faute dans un nom, une
 * réorientation de classe, un téléphone qui change n'avaient aucun chemin.
 *
 * Quatre règles vivent ici, et aucune n'est cosmétique :
 *
 * 1. **L'adresse du centre se verrouille dès qu'un compte existe.** Elle est
 *    l'identité de la personne *et* la clé qui la relie à son compte. La
 *    changer après coup laisserait une fiche pointant vers une adresse que
 *    l'annuaire ne connaît pas.
 * 2. **Le statut d'un élève se déduit de son inscription**, il ne se saisit
 *    pas. Une inscription ne peut pas exister sans classe : être inscrit
 *    *est* être élève. Saisir les deux, c'est se donner deux vérités qui
 *    divergeront, et devoir arbitrer un jour laquelle ment.
 * 3. **Changer de classe réécrit l'inscription**, la base n'en admettant
 *    qu'une par personne et par année. La trace est donc le **seul** souvenir
 *    de la classe d'avant : elle nomme l'ancienne et la nouvelle.
 * 4. **Rien ne part vers l'annuaire ici.** Éditer touche notre base ; porter
 *    le changement à Stalwart est un autre geste, explicite (FOUNDATIONS).
 */
import { NextRequest, NextResponse } from 'next/server';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { personnes, inscriptions, classes, attributsValeurs, affectations, matieres, dispenses } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { tracer } from '@/lib/sis/trace';
import { normaliserNom, normaliserPrenom } from '@/lib/sis/noms';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { constaterComptes } from '@/lib/sis/annuaire';
import { definitions, natureDuStatut, pourNature, poserValeurs, valeurFautive } from '@/lib/sis/attributs';
import { adresseVerrouillee, detailDeLaTrace, statutDeduit } from '@/lib/sis/correction';
import { statutAStocker } from '@/lib/sis/cursus';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { inscritLaDirection } from '@/lib/sis/fonctions';
import { jourDuCentre } from '@/lib/sis/horloge';
import { logger } from '@/lib/logger';
import { groupeDeColleDeLInscription } from '@/lib/sis/groupes-de-colle';
import { groupeDeLInscription } from '@/lib/sis/groupes-de-serie';



interface Corps {
  prenom?: unknown;
  nom?: unknown;
  email?: unknown;
  mailSecondaire?: unknown;
  codeInscription?: unknown;
  statut?: unknown;
  classeId?: unknown;
  annee?: unknown;
  statutCursus?: unknown;
  /** Les matières dont l'élève est dispensé cette année (0.04.12) ; absent : inchangées. */
  dispenses?: unknown;
  attributs?: unknown;
}

function texte(valeur: unknown): string {
  return typeof valeur === 'string' ? valeur.trim() : '';
}

/** Lit une personne et ce qui la décrit — ce que la fenêtre d'édition ouvre. */
export async function GET(request: NextRequest, contexte: { params: Promise<{ id: string }> }) {
  const verdict = await exigerEcran(request, 'inscriptions', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  const { id } = await contexte.params;

  try {
    const base = baseSis();
    const [fiche] = await base
      .select({
        id: personnes.id,
        email: personnes.email,
        mailSecondaire: personnes.mailSecondaire,
        codeInscription: personnes.codeInscription,
        prenom: personnes.prenom,
        nom: personnes.nom,
        statut: personnes.statut,
        etatInvitation: personnes.etatInvitation
      })
      .from(personnes)
      .where(eq(personnes.id, id))
      .limit(1);

    // 404 et non 403 pour ce qui est hors de portée : le refus ne doit pas
    // renseigner sur l'existence (garde du SIS).
    if (!fiche) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    const [inscription] = await base
      .select({
        classeId: inscriptions.classeId,
        classe: classes.nom,
        annee: inscriptions.annee,
        statutCursus: inscriptions.statutEleve,
        groupeTp: groupeDeLInscription('tp'),
        groupeColle: groupeDeColleDeLInscription()
      })
      .from(inscriptions)
      .leftJoin(classes, eq(classes.id, inscriptions.classeId))
      .where(eq(inscriptions.personneId, id))
      .orderBy(desc(inscriptions.annee))
      .limit(1);

    // Ses dispenses de l'année de son inscription (0.04.12).
    const sesDispenses = inscription
      ? (
          await base
            .select({ matiereId: dispenses.matiereId })
            .from(dispenses)
            .where(and(eq(dispenses.personneId, id), eq(dispenses.annee, inscription.annee)))
        ).map((d) => d.matiereId)
      : [];

    const toutes = await definitions();
    const applicables = pourNature(toutes, natureDuStatut(fiche.statut));
    const posees = new Map(
      (
        await base
          .select({ definitionId: attributsValeurs.definitionId, valeur: attributsValeurs.valeur })
          .from(attributsValeurs)
          .where(eq(attributsValeurs.personneId, id))
      ).map((v) => [v.definitionId, v.valeur])
    );

    // L'état du compte quitte la grille et se lit ici (§ 1ter du plan).
    const creds = await getStalwartCredentials(request);
    const comptes = creds ? await constaterComptes(creds, [fiche.email]) : new Map();

    // **Un enseignant tient à ses classes par ses affectations**, et il en a
    // plusieurs pour une même matière. On les rassemble par matière : c'est
    // ainsi qu'il les nomme, et c'est ce dont l'emploi du temps se servira.
    // Rendue **par matière**, avec les identifiants de classe : c'est ainsi
    // qu'un professeur la dit — « j'enseigne telle matière dans ces
    // classes-là » — et c'est ce que la fenêtre a besoin de modifier.
    const lignesAffectees = await base
      .select({
        matiereId: affectations.matiereId,
        matiere: matieres.nom,
        classeId: affectations.classeId,
        classe: classes.nom,
        annee: affectations.annee,
        depuis: affectations.depuis,
        notesAnterieures: affectations.notesAnterieures
      })
      .from(affectations)
      .leftJoin(classes, eq(classes.id, affectations.classeId))
      .leftJoin(matieres, eq(matieres.id, affectations.matiereId))
      .where(eq(affectations.personneId, id))
      .orderBy(matieres.nom, classes.nom);

    type Charge = { classeId: string; classe: string; depuis: string; notesAnterieures: boolean };
    const parMatiere = new Map<
      string,
      { matiereId: string; matiere: string; annee: string; charges: Charge[] }
    >();

    for (const ligne of lignesAffectees) {
      if (!ligne.matiereId) continue;
      const deja = parMatiere.get(ligne.matiereId) ?? {
        matiereId: ligne.matiereId,
        matiere: ligne.matiere ?? ligne.matiereId,
        annee: ligne.annee,
        charges: []
      };
      // La prise de charge et la clause vivent sur la **paire**, pas sur la
      // matière : un professeur peut prendre MP1 à la rentrée et MP2 en
      // janvier, et la frontière n'est pas la même.
      deja.charges.push({
        classeId: ligne.classeId,
        classe: ligne.classe ?? ligne.classeId,
        depuis: ligne.depuis,
        notesAnterieures: ligne.notesAnterieures
      });
      parMatiere.set(ligne.matiereId, deja);
    }

    const sesAffectations = [...parMatiere.values()];

    /**
     * **Qui tient quoi, cette année.** Sans cela l'écran ne pourrait pas
     * montrer qu'une classe est déjà prise, et le transfert se découvrirait
     * sur un refus de l'index unique — c'est-à-dire trop tard, et sans nom.
     *
     * Une soixantaine de lignes : le centre a neuf classes.
     *
     * **L'année vient des classes, pas de la personne.** La tirer de ses
     * propres affectations aurait rendu la liste vide précisément pour un
     * professeur qui arrive — c'est-à-dire dans le seul cas où le transfert
     * a lieu.
     */
    const [derniere] = await base
      .select({ annee: classes.annee })
      .from(classes)
      .orderBy(desc(classes.annee))
      .limit(1);

    const anneeCourante = derniere?.annee ?? null;

    const aujourdhui = jourDuCentre(new Date(), (await lireLaConfiguration(base)).fuseau);

    const detenteurs = await base
      .select({
        personneId: affectations.personneId,
        matiereId: affectations.matiereId,
        classeId: affectations.classeId,
        nom: personnes.nom,
        prenom: personnes.prenom,
        annee: affectations.annee
      })
      .from(affectations)
      .innerJoin(personnes, eq(personnes.id, affectations.personneId));

    return NextResponse.json({
      personne: fiche,
      inscription: inscription ?? null,
      dispenses: sesDispenses,
      affectations: sesAffectations,
      /**
       * Le jour du centre, dit par la route parce qu'ici seulement on connaît
       * son fuseau. C'est la prise de charge que l'écran proposera pour une
       * reprise ; le navigateur ne doit pas la redériver.
       */
      aujourdhui,
      detenteurs: detenteurs
        .filter((d) => d.matiereId && d.annee === anneeCourante)
        .map((d) => ({
          personneId: d.personneId,
          matiereId: d.matiereId,
          classeId: d.classeId,
          qui: `${d.prenom} ${d.nom}`.trim()
        })),
      compte: comptes.get(fiche.email.toLowerCase()) ?? 'inconnu',
      attributs: applicables.map((d) => ({ ...d, valeur: posees.get(d.id) ?? null }))
    });
  } catch (error) {
    if (error instanceof ConfigurationIncomplete) {
      return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    }

    logger.error('SIS : la fiche ne s’est pas lue', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}

export async function PATCH(request: NextRequest, contexte: { params: Promise<{ id: string }> }) {
  const verdict = await exigerEcran(request, 'inscriptions', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const { id } = await contexte.params;
  const corps = (await request.json().catch(() => ({}))) as Corps;

  try {
    const base = baseSis();
    const [avant] = await base
      .select({ id: personnes.id, email: personnes.email, statut: personnes.statut })
      .from(personnes)
      .where(eq(personnes.id, id))
      .limit(1);

    if (!avant) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    const prenom = normaliserPrenom(texte(corps.prenom));
    const nom = normaliserNom(texte(corps.nom));

    if (!prenom || !nom) {
      return NextResponse.json({ error: 'champs_manquants', champs: [!prenom && 'prenom', !nom && 'nom'].filter(Boolean) }, { status: 400 });
    }

    // **Le verrou d'adresse.** On interroge l'annuaire plutôt que de se fier à
    // l'état d'invitation : c'est l'existence du compte qui fait le lien, et
    // elle se constate là où elle vit.
    const email = texte(corps.email).toLowerCase() || avant.email;

    if (email !== avant.email) {
      const creds = await getStalwartCredentials(request);
      const comptes = creds ? await constaterComptes(creds, [avant.email]) : new Map();

      if (adresseVerrouillee(avant.email, email, comptes.get(avant.email.toLowerCase()) ?? 'inconnu')) {
        return NextResponse.json({ error: 'adresse_verrouillee', champs: ['email'] }, { status: 409 });
      }

      const [prise] = await base.select({ id: personnes.id }).from(personnes).where(eq(personnes.email, email)).limit(1);
      if (prise && prise.id !== id) {
        return NextResponse.json({ error: 'adresse_deja_prise', champs: ['email'] }, { status: 409 });
      }
    }

    // **Le code d'inscription reconnaît la personne** : il ne peut en désigner
    // qu'une (chantier 0.13, lot 6).
    const codeInscription = texte(corps.codeInscription) || null;
    if (codeInscription) {
      const [porteur] = await base
        .select({ id: personnes.id })
        .from(personnes)
        .where(eq(personnes.codeInscription, codeInscription))
        .limit(1);
      if (porteur && porteur.id !== id) {
        return NextResponse.json({ error: 'code_deja_pris', champs: ['codeInscription'] }, { status: 409 });
      }
    }

    const classeId = texte(corps.classeId);
    const annee = texte(corps.annee);
    const statutCursus = texte(corps.statutCursus) || null;

    if (classeId && !annee) {
      return NextResponse.json({ error: 'annee_manquante', champs: ['annee'] }, { status: 400 });
    }

    let classe: { id: string; nom: string; anneeDeCycle: number } | undefined;

    if (classeId) {
      const [trouvee] = await base
        .select({ id: classes.id, nom: classes.nom, anneeDeCycle: classes.anneeDeCycle })
        .from(classes)
        .where(eq(classes.id, classeId))
        .limit(1);

      if (!trouvee) return NextResponse.json({ error: 'classe_inconnue', champs: ['classeId'] }, { status: 400 });
      classe = trouvee;
    }

    const statut = statutDeduit(texte(corps.statut), avant.statut, !!classeId);

    // **La direction ne se touche que par l'administrateur applicatif** : ni
    // y entrer, ni en sortir, ni corriger la fiche d'un de ses membres.
    if ((statut === 'direction' || avant.statut === 'direction') && !inscritLaDirection(garde.session.roles)) {
      return NextResponse.json({ error: 'direction_reservee', champs: ['statut'] }, { status: 403 });
    }

    // Les champs du métier, filtrés par leur portée : un enseignant n'a pas de
    // moyenne du bac, et l'envoyer ne doit pas la lui poser.
    const toutes = await definitions();
    const applicables = new Map(pourNature(toutes, natureDuStatut(statut)).map((d) => [d.id, d]));
    const recus = (corps.attributs && typeof corps.attributs === 'object' ? corps.attributs : {}) as Record<string, unknown>;
    const valeurs: Array<{ definitionId: string; valeur: string }> = [];

    for (const [cle, brute] of Object.entries(recus)) {
      const definition = applicables.get(cle);
      if (!definition) continue;

      const valeur = texte(brute);
      if (valeur && valeurFautive(definition, valeur)) {
        return NextResponse.json({ error: 'valeur_fautive', champs: [cle] }, { status: 400 });
      }
      valeurs.push({ definitionId: cle, valeur });
    }

    // Les dispenses, si la carte les envoie : des matières du centre, rien d'autre.
    const dispensesLues = Array.isArray(corps.dispenses) ? [...new Set(corps.dispenses.filter((x): x is string => typeof x === 'string' && !!x.trim()))] : null;
    if (dispensesLues?.length) {
      const connues = await base.select({ id: matieres.id }).from(matieres).where(inArray(matieres.id, dispensesLues));
      if (connues.length !== dispensesLues.length) return NextResponse.json({ error: 'matiere_inconnue', champs: ['dispenses'] }, { status: 400 });
    }

    const [ancienne] = await base
      .select({ id: inscriptions.id, classe: classes.nom, annee: inscriptions.annee })
      .from(inscriptions)
      .leftJoin(classes, eq(classes.id, inscriptions.classeId))
      .where(eq(inscriptions.personneId, id))
      .orderBy(desc(inscriptions.annee))
      .limit(1);

    await base.transaction(async (tx) => {
      await tx
        .update(personnes)
        .set({ prenom, nom, email, statut, mailSecondaire: texte(corps.mailSecondaire) || null, codeInscription })
        .where(eq(personnes.id, id));

      if (classe) {
        const [meme] = await tx
          .select({ id: inscriptions.id })
          .from(inscriptions)
          .where(and(eq(inscriptions.personneId, id), eq(inscriptions.annee, annee)))
          .limit(1);

        // Une seule inscription par personne et par année : un changement de
        // classe **réécrit** la ligne, il ne s'ajoute pas à côté.
        if (meme) {
          await tx
            .update(inscriptions)
            .set({
              classeId: classe.id,
              anneeDeCycle: classe.anneeDeCycle,
              statutEleve: statutAStocker(classe.anneeDeCycle, statutCursus)
            })
            .where(eq(inscriptions.id, meme.id));
        } else {
          await tx.insert(inscriptions).values({
            id: crypto.randomUUID(),
            personneId: id,
            classeId: classe.id,
            annee,
            anneeDeCycle: classe.anneeDeCycle,
            statutEleve: statutAStocker(classe.anneeDeCycle, statutCursus)
          });
        }
      }

      await poserValeurs(tx, id, valeurs);

      // Les dispenses de l'année de l'inscription, remplacées d'un bloc (0.04.12).
      if (classe && dispensesLues) {
        await tx.delete(dispenses).where(and(eq(dispenses.personneId, id), eq(dispenses.annee, annee)));
        if (dispensesLues.length) {
          await tx.insert(dispenses).values(dispensesLues.map((matiereId) => ({ annee, personneId: id, matiereId, posePar: garde.adresse })));
        }
      }
    });

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'personne',
      objetId: id,
      detail: detailDeLaTrace(ancienne?.classe, classe?.nom)
    });

    return NextResponse.json({ id, email, statut });
  } catch (error) {
    logger.error('SIS : la correction a échoué', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
