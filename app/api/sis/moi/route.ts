import { NextRequest, NextResponse } from 'next/server';
import { and, desc, eq } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { personnes, inscriptions, classes, attributsDefinitions, attributsValeurs, affectations, matieres } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { lireFonctions, roleDeLaPersonne } from '@/lib/sis/fonctions';
import { titreDeLaFonction } from '@/lib/sis/titres';
import { statutAffiche } from '@/lib/sis/cursus';
import { natureDuStatut } from '@/lib/sis/attributs';
import { suiviDesEleves, type Suivi } from '@/lib/sis/suivi';
import { porteeDeLaPersonne, tientLeTemps } from '@/lib/sis/portee';
import { liensDeLEcran } from '@/lib/sis/liens';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, heureMuraleDuCentre, jourDuCentre } from '@/lib/sis/horloge';
import { sectionsTipe, type SectionTipe } from '@/lib/sis/tipe-suivi';
import { logger } from '@/lib/logger';
import { grillesDuNiveau } from '@/lib/sis/classe-fiches';
import { lireLesRangs } from '@/lib/sis/rangs-en-base';
import { moyenneIndicative } from '@/lib/sis/moyennes';
import type { RangsDeLEleve } from '@/lib/sis/rangs-des-moyennes';
import { quizDesEleves, type QuizDeFiche } from '@/lib/formulaires/notes-des-quiz';
import { groupeDeColleDeLInscription } from '@/lib/sis/groupes-de-colle';
import { groupeDeLInscription } from '@/lib/sis/groupes-de-serie';

/**
 * GET /api/sis/moi — sa fiche, et **seulement** la sienne.
 *
 * La route ne prend aucun identifiant. Ce n'est pas une commodité : un
 * paramètre serait une porte qu'il faudrait refermer à chaque appel, et
 * l'oubli d'un seul garde ouvrirait la fiche de tout le monde. **La personne
 * se déduit du compte qui demande**, par l'adresse du centre — la clé de
 * liaison partout ailleurs.
 *
 * Une personne sans ligne en base n'est pas une erreur : `sisadmin@` et les
 * comptes de recette en sont, et ils voient une fiche vide plutôt qu'un refus.
 */
export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'fiche', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  try {
    const base = baseSis();

    const lignes = await base
      .select({
        id: personnes.id,
        email: personnes.email,
        prenom: personnes.prenom,
        nom: personnes.nom,
        statut: personnes.statut,
        etatInvitation: personnes.etatInvitation,
        mailSecondaire: personnes.mailSecondaire,
        classeId: inscriptions.classeId,
        classe: classes.nom,
        annee: inscriptions.annee,
        anneeDeCycle: inscriptions.anneeDeCycle,
        statutCursus: inscriptions.statutEleve,
        groupeTp: groupeDeLInscription('tp'),
        groupeColle: groupeDeColleDeLInscription()
      })
      .from(personnes)
      .leftJoin(inscriptions, eq(inscriptions.personneId, personnes.id))
      .leftJoin(classes, eq(classes.id, inscriptions.classeId))
      .where(eq(personnes.email, verdict.garde.adresse))
      .orderBy(desc(inscriptions.annee))
      .limit(1);

    if (lignes.length === 0) {
      // Les listes vides sont rendues explicitement : une clé absente
      // obligerait l'écran à s'en garder, et il suffirait d'un `return` mal
      // placé pour qu'il tombe.
      return NextResponse.json({
        personne: null,
        affectations: [],
        attributs: [],
        roles: verdict.garde.session.roles
      });
    }

    const personne = lignes[0];

    // Les attributs métier : ceux que le centre a définis, et la valeur de
    // cette personne quand elle existe. Ils ne vivent que dans le SIS —
    // l'annuaire Stalwart ne porte aucun champ extensible.
    const attributs = await base
      .select({
        nom: attributsDefinitions.nom,
        libelle: attributsDefinitions.libelle,
        type: attributsDefinitions.type,
        valeur: attributsValeurs.valeur
      })
      .from(attributsDefinitions)
      .leftJoin(
        attributsValeurs,
        // **Les deux conditions, pas une.** Joindre sur la seule définition
        // rendrait la valeur de n'importe qui : la fiche de soi montrerait le
        // téléphone d'un autre. La portée se pose dans la jointure, pas après.
        and(
          eq(attributsValeurs.definitionId, attributsDefinitions.id),
          eq(attributsValeurs.personneId, personne.id)
        )
      )
      .orderBy(attributsDefinitions.libelle);

    // **Ce qu'un enseignant vient chercher sur sa fiche**, ce n'est pas une
    // classe — il en a plusieurs — mais ce qu'il enseigne et où.
    const nature = natureDuStatut(personne.statut);
    const sesAffectations =
      nature === 'enseignant'
        ? await base
            .select({ matiere: matieres.nom, classe: classes.nom })
            .from(affectations)
            .leftJoin(matieres, eq(matieres.id, affectations.matiereId))
            .leftJoin(classes, eq(classes.id, affectations.classeId))
            .where(eq(affectations.personneId, personne.id))
            .orderBy(matieres.rang, classes.nom)
        : [];

    // Le titre officiel se déduit de la fonction enregistrée : un superStaff
    // est « Direction pédagogique », et c'est cela qu'il doit lire — pas le
    // mot de vocabulaire qui le range avec les autres.
    const fonctions = await lireFonctions();

    /**
     * **L'élève lit son propre suivi** (chantier 0.12) — la même lecture que
     * celle que la scolarité fait de lui dans *Classes*, par le même module,
     * pour que les deux ne puissent pas donner deux chiffres.
     *
     * Rien pour qui n'en suit pas : un enseignant, l'administration. Rien non
     * plus sans classe — un candidat n'a pas encore de scolarité à suivre.
     */
    let suivi: (Suivi & { niveau?: string; generale?: { moyenne: number; rang: RangsDeLEleve | null } | null; quiz?: QuizDeFiche[] }) | null = null;
    // Le TIPE de l'élève (0.90) : titre, matière, encadrant, prochaine échéance.
    let tipe: SectionTipe | null = null;

    if (nature === 'eleve' && personne.classeId) {
      const configuration = await lireLaConfiguration(base);
      const annee = anneeScolaire(jourDuCentre(new Date(), configuration.fuseau));
      const portee = await porteeDeLaPersonne(base, verdict.garde.adresse, tientLeTemps(verdict.garde));

      // **Lue à la portée de la classe, rendue pour lui seul.** Sa portée sur
      // les notes est `soi`, et la grille ne retient un devoir qu'à la portée
      // `classe` : lue à la sienne, sa fiche n'aurait jamais montré une note
      // (constaté le 30 sept., à la première note posée). La route ne rend que
      // sa ligne — rien de ses camarades ne quitte le serveur.
      const suivis = await suiviDesEleves(base, {
        classeId: personne.classeId,
        annee,
        portee: { ...portee, toutes: true },
        tableau: await liensDeLEcran(base, 'notes'),
        fuseau: configuration.fuseau,
        delaiHeures: configuration.delaiJustificationHeures,
        maintenant: new Date(),
        // Il ne lit que les épreuves rendues (0.04.4).
        rendusSeuls: true
      });

      suivi = suivis.get(personne.id) ?? null;

      // **Ses rangs** (16 nov. 2026) : par matière, et de sa moyenne de toutes
      // les matières, pondérée par la grille par défaut de sa filière — sur
      // les épreuves rendues seules, comme ses moyennes.
      if (suivi) {
        const [{ niveau }] = await base.select({ niveau: classes.niveau }).from(classes).where(eq(classes.id, personne.classeId));
        const ponderation = (await grillesDuNiveau(base, niveau)).grilles.find((g) => g.parDefaut) ?? null;
        const rangs = await lireLesRangs(base, {
          annee,
          portee,
          tableau: await liensDeLEcran(base, 'notes'),
          rendusSeuls: true,
          ponderations: [{ id: '', coefficients: ponderation?.coefficients ?? null }],
          niveau
        });
        const moyenne = moyenneIndicative(suivi.matieres, ponderation?.coefficients ?? null);
        suivi = {
          ...suivi,
          niveau,
          matieres: suivi.matieres.map((m) => ({ ...m, rang: m.moyenne === null ? null : rangs.dansLaMatiere(personne.classeId!, m.matiereId, personne.id) })),
          generale: moyenne === null ? null : { moyenne, rang: rangs.globaux(personne.id)[''] ?? null }
        };
      }
      tipe =
        (await sectionsTipe(base, annee, personne.classeId, [personne.id], heureMuraleDuCentre(new Date(), configuration.fuseau).replace('T', ' '))).get(personne.id) ??
        null;
      // Les observations du colleur sont du rapport, qu'il publie : l'élève
      // les lit dans ses rapports, pas sur sa fiche (0.22.2, lot 4).
      if (suivi) suivi = { ...suivi, colles: suivi.colles.map((m) => ({ ...m, colles: m.colles.map((c) => ({ ...c, observations: null })) })) };
      // Ses quiz (0.68) : ceux dont la correction lui est due.
      if (suivi) suivi = { ...suivi, quiz: (await quizDesEleves(base, { annee, eleveIds: [personne.id], pourLEleve: true }, new Date())).get(personne.id) ?? [] };
    }

    return NextResponse.json({
      personne: {
        ...personne,
        // `1/2` ne se stocke pas : il se relit de l'année de cycle.
        statutCursus: statutAffiche(personne.anneeDeCycle, personne.statutCursus),
        titre: titreDeLaFonction(roleDeLaPersonne(personne, fonctions)),
        nature
      },
      affectations: sesAffectations,
      attributs: attributs.filter((a) => a.valeur !== null),
      suivi,
      tipe,
      roles: verdict.garde.session.roles
    });
  } catch (error) {
    logger.error('SIS : la fiche a échoué', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'indisponible' }, { status: 503 });
  }
}
