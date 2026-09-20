/**
 * GET /api/sis/moyennes — les notes rangées, classe par classe et matière par
 * matière (chantier 0.04, lot 4.1).
 *
 * **Ce que la route rend, et ce qu'elle ne rend pas.** Elle rend les **notes
 * harmonisées** de chaque DS, et les **coefficients** que le centre leur a
 * donnés. Elle ne rend **aucune moyenne** : celle-ci se calcule dans la page,
 * après qu'on a posé ou changé les coefficients (règle 28). La renvoyer d'ici
 * la figerait au moment de la requête, et le bouton *Appliquer* n'aurait plus
 * rien à appliquer.
 *
 * **Une grille par (classe, matière).** C'est ainsi qu'on suit une classe dans
 * la durée : toutes les notes d'une matière côte à côte, un DS par colonne.
 *
 * **Le professeur y voit ses classes et sa matière, et la barre de filtre lui
 * est masquée.** Ce n'est pas un droit de moins — c'est la page qui ne lui
 * propose que ce qui le regarde.
 */
import { NextRequest, NextResponse } from 'next/server';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import {
  affectations,
  classes,
  devoirs,
  inscriptions,
  matieres,
  notes,
  periodes,
  personnes,
  trimestres
} from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { etendueSurLesNotes, porteeDeLaPersonne, tientLeTemps } from '@/lib/sis/portee';
import { liensDeLEcran } from '@/lib/sis/liens';
import { harmoniser, pourAfficher, type Copie } from '@/lib/sis/calcul';
import { trimestreDuJour } from '@/lib/sis/devoir';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { nomAffiche } from '@/lib/sis/noms';
import { logger } from '@/lib/logger';

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'notes', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;

  try {
    const base = baseSis();
    const configuration = await lireLaConfiguration(base);
    const annee = anneeScolaire(jourDuCentre(new Date(), configuration.fuseau));

    const portee = await porteeDeLaPersonne(base, garde.adresse, tientLeTemps(garde));
    const tableau = await liensDeLEcran(base, 'notes');
    const regleLesCoefficients = garde.peut('notes', 'saisir');

    /**
     * **Ce que le professeur regarde est décidé ici, pas à l'écran.**
     *
     * Il enseigne une matière dans des classes : sa page s'ouvre dessus, et
     * la barre de filtre lui est masquée. Laisser le filtre ouvert
     * reviendrait à lui montrer qu'il existe autre chose — et à compter sur
     * lui pour ne pas y aller.
     */
    const siennes = portee.toutes
      ? null
      : await base
          .selectDistinct({ classeId: affectations.classeId, matiereId: affectations.matiereId })
          .from(affectations)
          .where(
            and(eq(affectations.personneId, portee.personneId ?? ''), eq(affectations.annee, annee))
          );

    const bornes = await base
      .select({ id: trimestres.id, rang: trimestres.rang, debut: trimestres.debut, fin: trimestres.fin })
      .from(trimestres)
      .where(eq(trimestres.annee, annee))
      .orderBy(asc(trimestres.rang));

    /** Tous les devoirs publiés de l'année, avec ce qui les pèse et les échelle. */
    const lesDevoirs = await base
      .select({
        id: devoirs.id,
        periodeId: devoirs.periodeId,
        libelle: periodes.libelle,
        jour: periodes.debutLe,
        matiereId: periodes.matiereId,
        matiere: matieres.nom,
        matiereCourt: matieres.nomCourt,
        coefficient: devoirs.coefficient,
        noteMin20: devoirs.noteMin20,
        noteMax20: devoirs.noteMax20
      })
      .from(devoirs)
      .innerJoin(periodes, eq(periodes.id, devoirs.periodeId))
      .leftJoin(matieres, eq(matieres.id, periodes.matiereId))
      .where(eq(periodes.annee, annee))
      .orderBy(asc(periodes.debutLe));

    if (lesDevoirs.length === 0) {
      return NextResponse.json({ annee, grilles: [], regleLesCoefficients, filtreOuvert: !siennes });
    }

    const ids = lesDevoirs.map((d) => d.id);

    const toutesLesNotes = await base
      .select({
        devoirId: notes.devoirId,
        personneId: notes.personneId,
        valeur: notes.valeur,
        absent: notes.absent
      })
      .from(notes)
      .where(inArray(notes.devoirId, ids));

    const eleves = await base
      .select({
        personneId: personnes.id,
        nom: personnes.nom,
        prenom: personnes.prenom,
        classeId: inscriptions.classeId,
        classe: classes.nom
      })
      .from(inscriptions)
      .innerJoin(personnes, eq(personnes.id, inscriptions.personneId))
      .innerJoin(classes, eq(classes.id, inscriptions.classeId))
      .where(eq(inscriptions.annee, annee))
      .orderBy(asc(classes.nom), asc(personnes.nom), asc(personnes.prenom));

    /**
     * **L'harmonisation se refait ici aussi** — c'est la règle 3 : un nombre
     * mis en réserve se périmerait dès qu'une copie est revue. Elle porte sur
     * l'épreuve **entière**, donc sur les notes du devoir sans distinction de
     * classe (règle 4).
     */
    const sur20 = new Map<string, Map<string, number>>();

    for (const d of lesDevoirs) {
      if (d.noteMin20 === null || d.noteMax20 === null) continue;

      const copies: Copie[] = toutesLesNotes
        .filter((n) => n.devoirId === d.id)
        .map((n) => ({
          personneId: n.personneId,
          valeur: n.valeur === null ? null : Number(n.valeur),
          absent: n.absent
        }));

      const h = harmoniser(copies, { min: Number(d.noteMin20), max: Number(d.noteMax20) });
      if (h.ok) sur20.set(d.id, h.notes);
    }

    /** Une grille par (classe, matière) — et rien pour ce qui n'a pas de matière. */
    const grilles: Array<{
      classeId: string;
      classe: string;
      matiereId: string;
      matiere: string;
      devoirs: Array<{
        id: string;
        libelle: string;
        jour: string;
        trimestre: number | null;
        coefficient: string;
        /** Vrai quand l'épreuve n'a pas de fourchette : rien n'est sur 20. */
        sansEchelle: boolean;
      }>;
      eleves: Array<{
        personneId: string;
        eleve: string;
        /** Une note sur 20 par devoir, `null` quand rien n'est saisi ou que l'élève était absent. */
        notes: Record<string, number | null>;
      }>;
    }> = [];

    const parClasse = new Map<string, typeof eleves>();
    for (const e of eleves) {
      parClasse.set(e.classeId, [...(parClasse.get(e.classeId) ?? []), e]);
    }

    const devoirsParMatiere = new Map<string, typeof lesDevoirs>();
    for (const d of lesDevoirs) {
      if (!d.matiereId) continue;
      devoirsParMatiere.set(d.matiereId, [...(devoirsParMatiere.get(d.matiereId) ?? []), d]);
    }

    for (const [classeId, sesEleves] of parClasse) {
      for (const [matiereId, sesDevoirs] of devoirsParMatiere) {
        // Le professeur ne voit que sa matière dans ses classes.
        if (siennes && !siennes.some((s) => s.classeId === classeId && s.matiereId === matiereId)) {
          continue;
        }

        // La portée de l'écran vaut aussi ici : un remplaçant ne voit pas ce
        // qui précède son arrivée (règle 23).
        const lisibles = sesDevoirs.filter(
          (d) =>
            portee.toutes || etendueSurLesNotes(tableau, portee, classeId, d.jour) === 'classe'
        );

        // Un devoir ne concerne cette classe que si l'un de ses élèves y a une
        // note — ou s'il la vise. On lit la première forme : elle suffit à
        // ranger, et elle ne demande pas une requête de plus.
        const concernes = lisibles.filter((d) =>
          toutesLesNotes.some(
            (n) => n.devoirId === d.id && sesEleves.some((e) => e.personneId === n.personneId)
          )
        );

        if (concernes.length === 0) continue;

        grilles.push({
          classeId,
          classe: sesEleves[0].classe,
          matiereId,
          matiere: concernes[0].matiere ?? matiereId,
          devoirs: concernes.map((d) => ({
            id: d.id,
            libelle: d.libelle,
            jour: d.jour,
            trimestre: trimestreDuJour(d.jour, bornes)?.rang ?? null,
            coefficient: d.coefficient,
            sansEchelle: d.noteMin20 === null || d.noteMax20 === null
          })),
          eleves: sesEleves.map((e) => ({
            personneId: e.personneId,
            eleve: nomAffiche(e.prenom, e.nom),
            notes: Object.fromEntries(
              concernes.map((d) => {
                const n = sur20.get(d.id)?.get(e.personneId);
                return [d.id, n === undefined ? null : pourAfficher(n)];
              })
            )
          }))
        });
      }
    }

    return NextResponse.json({
      annee,
      grilles: grilles.sort(
        (a, b) => a.classe.localeCompare(b.classe) || a.matiere.localeCompare(b.matiere)
      ),
      /** Seule la scolarité règle les coefficients ; le professeur lit. */
      regleLesCoefficients,
      /** Masquée pour le professeur : sa page ne lui propose que ce qui le regarde. */
      filtreOuvert: !siennes
    });
  } catch (error) {
    if (error instanceof ConfigurationIncomplete) {
      return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    }

    logger.error('SIS : les moyennes ne se sont pas lues', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
