import { NextRequest, NextResponse } from 'next/server';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { personnes, inscriptions, classes, attributsValeurs, affectations, matieres } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { inscritLaDirection, lireFonctions, roleDeLaPersonne } from '@/lib/sis/fonctions';
import { titreDeLaFonction } from '@/lib/sis/titres';
import { statutAffiche, statutAStocker } from '@/lib/sis/cursus';
import { tracer } from '@/lib/sis/trace';
import { normaliserNom, normaliserPrenom } from '@/lib/sis/noms';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { constaterComptes, groupesDuCentre, type CompteConstate } from '@/lib/sis/annuaire';
import { logger } from '@/lib/logger';
import { groupeDeColleDeLInscription } from '@/lib/sis/groupes-de-colle';
import { groupeDeLInscription } from '@/lib/sis/groupes-de-serie';
import { correspond } from '@/lib/sis/filtre-texte';
import { arriveesDesAdresses, etatDAcces } from '@/lib/sis/acces';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { statutDeduit } from '@/lib/sis/correction';

/**
 * GET /api/sis/personnes — ce que montre une grille de l'annuaire.
 *
 * Deux dépôts, jamais confondus : la base SIS dit **qui est inscrit** (le
 * métier, l'intention), l'annuaire dit **qui a un compte** (le fait). La
 * seconde se constate à chaque rendu par l'adresse, et ne se range jamais en
 * base — un duplicata vieillirait en silence.
 *
 * **La portée dit quelle grille on regarde** : une classe, les candidats, les
 * enseignants. Ce n'est pas un écran de plus — les droits restent ceux
 * d'`inscriptions`, sans quoi il faudrait une ligne de droits par classe, à
 * refaire chaque rentrée.
 *
 * L'inscription est annuelle et la personne durable : la jointure prend la
 * plus récente, faute de quoi un ancien apparaîtrait sans classe et un
 * redoublant deux fois.
 */
export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'inscriptions', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  const parametres = request.nextUrl.searchParams;
  const portee = (parametres.get('portee') ?? '').trim();
  const cherche = (parametres.get('q') ?? '').trim();
  const invitation = (parametres.get('invitation') ?? '').trim();
  /** Le statut d'accès (0.18) : `a_inviter`, `a_relancer`, `rejoint`, ou tous. */
  const filtreAcces = (parametres.get('acces') ?? '').trim();
  // `a_preciser` répond à une question que le centre se pose vraiment à la
  // rentrée : « de qui ne sait-on pas encore s'il est 3/2, 5/2 ou 7/2 ? ».
  // Sans elle, ce sont cent deux lignes à retrouver à l'œil.
  const cursus = (parametres.get('cursus') ?? '').trim();

  try {
    const base = baseSis();

    // L'inscription retenue est la plus récente de la personne : sans ce rang,
    // un redoublant apparaîtrait dans deux classes à la fois.
    const derniere = base.$with('derniere').as(
      base
        .select({
          personneId: inscriptions.personneId,
          classeId: inscriptions.classeId,
          annee: inscriptions.annee,
          anneeDeCycle: inscriptions.anneeDeCycle,
          statutCursus: inscriptions.statutEleve,
          groupeTp: groupeDeLInscription('tp').as('groupe_tp'),
          groupeColle: groupeDeColleDeLInscription().as('groupe_colle'),
          rang: sql<number>`row_number() over (partition by ${inscriptions.personneId} order by ${inscriptions.annee} desc)`.as('rang')
        })
        .from(inscriptions)
    );

    // Le téléphone prend la place gagnée par les colonnes supprimées : c'est
    // ce que le staff ouvre l'écran pour trouver.
    const tel = base.$with('tel').as(
      base
        .select({ personneId: attributsValeurs.personneId, valeur: attributsValeurs.valeur })
        .from(attributsValeurs)
        .where(eq(attributsValeurs.definitionId, 'telephone'))
    );

    // Le rang du concours d'accès appartient à la personne : il la suit
    // depuis sa candidature, et survit à l'inscription qu'il a causée.
    const rang = base.$with('rang').as(
      base
        .select({ personneId: attributsValeurs.personneId, valeur: attributsValeurs.valeur })
        .from(attributsValeurs)
        .where(eq(attributsValeurs.definitionId, 'rang_admission'))
    );

    // **Un enseignant tient à ses classes par ses affectations**, et il en a
    // plusieurs : la matière est ce qui les rassemble.
    const sesMatieres = base.$with('ses_matieres').as(
      base
        .select({
          personneId: affectations.personneId,
          // Le **nom court** : la colonne est étroite, et « Culture arabe et
          // traduction » y tiendrait moins bien que « Arabe ».
          liste: sql<string>`string_agg(distinct ${matieres.nomCourt}, ', ' order by ${matieres.nomCourt})`.as('liste')
        })
        .from(affectations)
        .leftJoin(matieres, eq(matieres.id, affectations.matiereId))
        .groupBy(affectations.personneId)
    );

    // **Chaque population a sa grille.** Une portée inconnue est lue comme un
    // identifiant de classe : c'est ce qui permet aux neuf classes d'exister
    // sans qu'aucune ne soit écrite ici.
    const PAR_STATUT: Record<string, string> = {
      candidats: 'candidat',
      eleves: 'eleve',
      enseignants: 'enseignant',
      administration: 'administration',
      direction: 'direction',
      anciens: 'ancien'
    };

    const conditions = [
      PAR_STATUT[portee]
        ? eq(personnes.statut, PAR_STATUT[portee])
        : portee
          ? eq(derniere.classeId, portee)
          // Sans portée, ce sont les élèves : la grille de la scolarité est
          // celle qu'on ouvre en arrivant.
          : eq(personnes.statut, 'eleve'),
      invitation ? eq(personnes.etatInvitation, invitation) : undefined,
      cursus === 'a_preciser'
        ? and(eq(derniere.anneeDeCycle, 2), isNull(derniere.statutCursus))
        : cursus
          ? eq(derniere.statutCursus, cursus)
          : undefined
    ].filter(Boolean);

    const toutes = await base
      .with(derniere, tel, rang, sesMatieres)
      .select({
        id: personnes.id,
        email: personnes.email,
        prenom: personnes.prenom,
        nom: personnes.nom,
        statut: personnes.statut,
        etatInvitation: personnes.etatInvitation,
        inviteeLe: personnes.inviteeLe,
        invitationRefus: personnes.invitationRefus,
        // L'écran en a besoin pour savoir qui est invitable : sans canal,
        // pas d'invitation, et le bouton doit le dire avant le clic.
        mailSecondaire: personnes.mailSecondaire,
        classe: classes.nom,
        classeId: derniere.classeId,
        annee: derniere.annee,
        anneeDeCycle: derniere.anneeDeCycle,
        statutCursus: derniere.statutCursus,
        groupeTp: derniere.groupeTp,
        groupeColle: derniere.groupeColle,
        telephone: tel.valeur,
        rangAdmission: rang.valeur,
        matieres: sesMatieres.liste
      })
      .from(personnes)
      .leftJoin(derniere, and(eq(derniere.personneId, personnes.id), eq(derniere.rang, 1)))
      .leftJoin(classes, eq(classes.id, derniere.classeId))
      .leftJoin(tel, eq(tel.personneId, personnes.id))
      .leftJoin(rang, eq(rang.personneId, personnes.id))
      .leftJoin(sesMatieres, eq(sesMatieres.personneId, personnes.id))
      .where(and(...conditions))
      .orderBy(personnes.nom, personnes.prenom);

    // Le titre officiel se déduit de la fonction enregistrée : une fonction
    // qui change emporte le titre avec elle.
    const fonctions = await lireFonctions();

    // **Le filtre texte se joue ici, sur ce que la carte montre** — classe,
    // cursus, téléphone, matières, titre —, et non en SQL sur le seul nom :
    // « MP2 » ne rendait rien. La portée a déjà borné la liste à une grille.
    // **Où en est l'accès de chacun** (0.18) : l'invitation sur la fiche,
    // l'arrivée et la dernière connexion dans l'identité du socle.
    const configuration = await lireLaConfiguration(base);
    const arrivees = await arriveesDesAdresses(base, toutes.map((l) => l.email));
    const maintenant = new Date();
    const avecAcces = toutes.map(({ inviteeLe, invitationRefus, ...l }) => ({
      ...l,
      acces: etatDAcces(
        { etatInvitation: l.etatInvitation, inviteeLe, invitationRefus },
        arrivees.get(l.email.trim().toLowerCase()) ?? { rejointLe: null, derniereConnexion: null },
        configuration.fuseau,
        maintenant
      )
    }));
    const filtrees = filtreAcces
      ? avecAcces.filter((l) =>
          filtreAcces === 'a_relancer'
            ? l.acces.etat === 'invitee' || l.acces.etat === 'expiree'
            : filtreAcces === 'a_inviter'
              ? l.acces.etat === 'a_inviter' || l.acces.etat === 'refusee'
              : l.acces.etat === filtreAcces
        )
      : avecAcces;

    const lignes = cherche
      ? filtrees.filter((l) =>
          correspond(cherche, [
            l.prenom,
            l.nom,
            l.email,
            l.classe,
            statutAffiche(l.anneeDeCycle, l.statutCursus),
            l.rangAdmission,
            l.telephone,
            l.matieres,
            titreDeLaFonction(roleDeLaPersonne(l, fonctions))
          ])
        )
      : filtrees;

    const creds = await getStalwartCredentials(request);
    const [comptes, groupes] = creds
      ? await Promise.all([constaterComptes(creds, lignes.map((l) => l.email)), groupesDuCentre(creds)])
      : [new Map<string, CompteConstate>(), new Map<string, string>()];

    return NextResponse.json({
      personnes: lignes.map((ligne) => {
        const compte = comptes.get(ligne.email.trim().toLowerCase());
        const sesClasses = (compte?.groupes ?? []).map((id) => groupes.get(id)).filter(Boolean);

        // **Le témoin de divergence.** Il remplace la colonne « compte » : un
        // compte qui manque, ou une classe que l'annuaire ignore, appelle une
        // synchronisation. Quand l'annuaire n'a pas répondu (aucun groupe lu),
        // le témoin se tait plutôt que d'accuser tout le monde à tort.
        const aSynchroniser =
          !compte || (groupes.size > 0 && !!ligne.classe && !sesClasses.includes(ligne.classe));

        return {
          ...ligne,
          compte: compte?.etat ?? 'absent',
          roles: compte?.roles ?? [],
          aSynchroniser,
          titre: titreDeLaFonction(roleDeLaPersonne(ligne, fonctions)),
          // `1/2` ne se stocke pas : il se relit de l'année de cycle.
          statutCursus: statutAffiche(ligne.anneeDeCycle, ligne.statutCursus)
        };
      }),
      // **Le droit d'écrire est celui de l'action `ecrire`, pas de celle qui
      // a ouvert la porte.** La garde a vérifié `consulter` pour rendre cette
      // liste ; son verdict porte donc l'accès en lecture, qui vaut `lecture`
      // pour un superStaff. S'en servir ici lui cachait les boutons alors que
      // les routes acceptaient ses écritures — l'écran se croyait en lecture
      // seule. Cacher ne fait pas interdire, et ne devrait pas empêcher non
      // plus : le garde revérifie de toute façon avant d'écrire.
      // *Direction* ne s'écrit que par l'administrateur applicatif.
      peutEcrire: verdict.garde.ecrit('inscriptions') && (portee !== 'direction' || inscritLaDirection(verdict.garde.session.roles))
    });
  } catch (error) {
    logger.error('SIS : la liste des personnes a échoué', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'La base SIS est injoignable' }, { status: 503 });
  }
}

/**
 * POST /api/sis/personnes — inscrire une personne.
 *
 * **L'écriture va d'abord en base SIS**, et rien ne monte dans l'annuaire ici :
 * l'inscription est un fait du métier, la création du compte est un geste
 * séparé et explicite (T4.4). Une personne inscrite sans compte est un état
 * licite — c'est même le cas ordinaire avant l'invitation.
 *
 * Les vocabulaires fermés sont vérifiés **avant** l'insertion, bien que la base
 * les tienne aussi par `CHECK` : le refus doit nommer le champ fautif, ce
 * qu'une erreur de contrainte ne fait pas lisiblement.
 */
// `enseignant`, `administration` et `direction` s'inscrivent aussi : ce sont
// les écrans *Enseignants*, *Administration* et *Direction* qui les envoient.
const STATUTS = new Set(['candidat', 'eleve', 'ancien', 'enseignant', 'administration', 'direction']);


interface Corps {
  email?: unknown;
  prenom?: unknown;
  nom?: unknown;
  mailSecondaire?: unknown;
  codeInscription?: unknown;
  statut?: unknown;
  classeId?: unknown;
  annee?: unknown;
  anneeDeCycle?: unknown;
  statutCursus?: unknown;
}

function texte(valeur: unknown): string {
  return typeof valeur === 'string' ? valeur.trim() : '';
}

export async function POST(request: NextRequest) {
  const verdict = await exigerEcran(request, 'inscriptions', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const corps = (await request.json().catch(() => ({}))) as Corps;

  const email = texte(corps.email).toLowerCase();
  // La forme se conforme à l'écriture, jamais à l'affichage : conformer au
  // rendu laisserait la base se remplir de casses divergentes, et le tri les
  // montrerait toutes.
  const prenom = normaliserPrenom(texte(corps.prenom));
  const nom = normaliserNom(texte(corps.nom));
  const demande = texte(corps.statut) || 'candidat';

  const manquants = [
    !email && 'email',
    !prenom && 'prenom',
    !nom && 'nom'
  ].filter(Boolean) as string[];

  if (manquants.length > 0) {
    return NextResponse.json({ error: 'champs_manquants', champs: manquants }, { status: 400 });
  }
  if (!email.includes('@')) {
    return NextResponse.json({ error: 'email_invalide', champs: ['email'] }, { status: 400 });
  }
  if (!STATUTS.has(demande)) {
    return NextResponse.json({ error: 'statut_inconnu', champs: ['statut'] }, { status: 400 });
  }

  // **La direction s'inscrit par l'administrateur applicatif seul** ; le
  // superStaff, qui tient les inscriptions, inscrit tout le reste.
  if (demande === 'direction' && !inscritLaDirection(garde.session.roles)) {
    return NextResponse.json({ error: 'direction_reservee', champs: ['statut'] }, { status: 403 });
  }

  const classeId = texte(corps.classeId);
  const annee = texte(corps.annee);
  const statutCursus = texte(corps.statutCursus) || null;

  // L'inscription est facultative : on peut inscrire une personne avant que sa
  // classe existe, et la rentrée en produira beaucoup.
  const inscrit = !!classeId;
  // **Le statut d'un élève se déduit de son inscription**, à la création comme
  // à la correction (`statutDeduit`) : créée avec une classe, une personne
  // restait « candidat », et l'écran *Élèves* ne la montrait pas (26 oct.).
  const statut = statutDeduit(demande, 'candidat', inscrit);

  if (inscrit && !annee) {
    return NextResponse.json({ error: 'annee_manquante', champs: ['annee'] }, { status: 400 });
  }

  try {
    const base = baseSis();

    const deja = await base.select({ id: personnes.id }).from(personnes).where(eq(personnes.email, email)).limit(1);

    if (deja.length > 0) {
      // Un doublon d'adresse se rend en erreur, **jamais fusionné en silence** :
      // deux personnes derrière une même identité, personne ne le rattrape.
      return NextResponse.json({ error: 'adresse_deja_prise', champs: ['email'] }, { status: 409 });
    }

    const codeInscription = texte(corps.codeInscription) || null;
    if (codeInscription) {
      const [porteur] = await base.select({ id: personnes.id }).from(personnes).where(eq(personnes.codeInscription, codeInscription)).limit(1);
      if (porteur) return NextResponse.json({ error: 'code_deja_pris', champs: ['codeInscription'] }, { status: 409 });
    }

    let classe: { id: string; annee: string; anneeDeCycle: number } | undefined;

    if (inscrit) {
      const trouvee = await base
        .select({ id: classes.id, annee: classes.annee, anneeDeCycle: classes.anneeDeCycle })
        .from(classes)
        .where(eq(classes.id, classeId))
        .limit(1);

      if (trouvee.length === 0) {
        return NextResponse.json({ error: 'classe_inconnue', champs: ['classeId'] }, { status: 400 });
      }
      classe = trouvee[0];
    }

    const id = crypto.randomUUID();

    await base.transaction(async (tx) => {
      await tx.insert(personnes).values({ id, email, prenom, nom, statut, mailSecondaire: texte(corps.mailSecondaire) || null, codeInscription });

      if (classe) {
        await tx.insert(inscriptions).values({
          id: crypto.randomUUID(),
          personneId: id,
          classeId: classe.id,
          annee,
          // L'année de cycle vient de la classe : la saisir deux fois, c'est
          // se donner deux vérités qui divergeront.
          anneeDeCycle: classe.anneeDeCycle,
          // `1/2` ne s'écrit jamais : il se relit de l'année de cycle de la
          // classe (lib/sis/cursus.ts).
          statutEleve: statutAStocker(classe.anneeDeCycle, statutCursus)
        });
      }
    });

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'personne',
      objetId: id,
      detail: inscrit ? `inscription ${annee}` : 'sans inscription'
    });

    return NextResponse.json({ id, email }, { status: 201 });
  } catch (error) {
    logger.error('SIS : l’inscription a échoué', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
