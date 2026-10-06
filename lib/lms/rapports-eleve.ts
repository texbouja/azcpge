import { and, asc, eq, gte, inArray, lt, sql } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { fichiersInclus, type FichierInclus } from '@/lib/lms/enonces';
import { collesClotures, collesEvaluations, collesEvaluationsNotes, collesPlanches, collesPublications, collesVoies, grilleColles, matieres, personnes, seances } from '@/db/schema';
import { etatDeLEvaluation } from '@/lib/lms/evaluation';
import { estUneVoie, VOIE_PAR_DEFAUT } from '@/lib/lms/voie';
import { nomAffiche } from '@/lib/sis/noms';

type Base = ReturnType<typeof baseSis>;

/**
 * **Les rapports de colle d'un élève, tels qu'il les lit** (chantier 0.22.2,
 * lot 2). Un rapport se lit **publié** : par le geste du colleur
 * (`colles_publications`), ou complet — son PDF parti
 * (`rapport_envoye_le`) —, ou, dans la voie de fin de semaine, sa colle
 * close, fût-ce d'elle-même passé le délai (lot 4). L'énoncé ne part que si le rapport est complet ou
 * si la case de la publication le dit : **le serveur le retient**, l'écran
 * n'a rien à cacher.
 */
export interface EnonceLu {
  mode: string;
  /** Le texte du colleur, tel qu'écrit (riche : JSON ; markdown : texte) ; nul pour un fichier. */
  source: string | null;
  fichierNom: string | null;
  /** Le nœud du fichier déposé, dans le Drive du centre ; l'élève le lit s'il lui est partagé. */
  fichier: string | null;
  /** Les fichiers du dépôt que l'énoncé inclut (0.22.9). */
  inclus: FichierInclus[];
}

export interface RapportLu {
  id: string;
  /** La séance de la colle : son fil s'y attache (lot 5). */
  seanceId: string;
  jour: string;
  nature: string;
  matiereId: string;
  matiere: string;
  colleur: string | null;
  rubriques: Array<{ libelle: string; maximum: number; note: number }>;
  note: number;
  bareme: number;
  observations: string | null;
  complet: boolean;
  enonce: EnonceLu | null;
}

/** Ce qui se montre d'un rapport : publié ou complet ; l'énoncé, complet ou coché. Pur. */
export function visibilite(e: { publie: boolean; enonceALEcran: boolean; rapportEnvoyeLe: Date | null }): { rapport: boolean; enonce: boolean } {
  const complet = e.rapportEnvoyeLe !== null;
  return { rapport: complet || e.publie, enonce: complet || (e.publie && e.enonceALEcran) };
}

/** `maintenant` : l'heure murale du centre — une colle se ferme d'elle-même 24 h après sa fin. */
export async function lesRapportsDeLEleve(base: Base, eleveId: string, annee: string, maintenant: string): Promise<RapportLu[]> {
  const lignes = await base
    .selectDistinctOn([collesEvaluations.id], {
      id: collesEvaluations.id,
      creneauId: collesEvaluations.creneauId,
      semaine: collesEvaluations.semaine,
      observations: collesEvaluations.observations,
      rapportEnvoyeLe: collesEvaluations.rapportEnvoyeLe,
      seanceId: seances.id,
      debut: seances.debut,
      fin: seances.fin,
      colleurId: seances.colleurId,
      closeLe: collesClotures.closeLe,
      voie: collesVoies.voie,
      nature: seances.type,
      matiereId: seances.matiereId,
      matiere: matieres.nom,
      colleurNom: personnes.nom,
      colleurPrenom: personnes.prenom,
      publieLe: collesPublications.publieLe,
      enonceALEcran: collesPublications.enonceALEcran
    })
    .from(collesEvaluations)
    .innerJoin(
      seances,
      and(
        eq(seances.creneauColleId, collesEvaluations.creneauId),
        gte(seances.debut, sql`${collesEvaluations.semaine}::timestamp`),
        lt(seances.debut, sql`${collesEvaluations.semaine}::timestamp + interval '7 days'`)
      )
    )
    .innerJoin(matieres, eq(matieres.id, seances.matiereId))
    .leftJoin(personnes, eq(personnes.id, seances.colleurId))
    .leftJoin(collesPublications, and(eq(collesPublications.creneauId, collesEvaluations.creneauId), eq(collesPublications.semaine, collesEvaluations.semaine)))
    .leftJoin(collesClotures, and(eq(collesClotures.creneauId, collesEvaluations.creneauId), eq(collesClotures.semaine, collesEvaluations.semaine)))
    .leftJoin(collesVoies, eq(collesVoies.personneId, seances.colleurId))
    .where(and(eq(collesEvaluations.eleveId, eleveId), eq(seances.annee, annee)))
    .orderBy(asc(collesEvaluations.id), asc(seances.debut));

  const lisibles = lignes
    .map((l) => {
      const voie = l.voie && estUneVoie(l.voie) ? l.voie : VOIE_PAR_DEFAUT;
      const close = etatDeLEvaluation(l.debut, l.fin, maintenant, l.closeLe !== null) === 'close';
      const publie = l.publieLe !== null || (voie === 'fin_de_semaine' && close);
      return { ...l, vu: visibilite({ publie, enonceALEcran: !!l.enonceALEcran, rapportEnvoyeLe: l.rapportEnvoyeLe }) };
    })
    .filter((l) => l.vu.rapport && l.matiereId);
  if (!lisibles.length) return [];

  const [notes, grille, planches] = await Promise.all([
    base
      .select({ evaluationId: collesEvaluationsNotes.evaluationId, rubriqueId: collesEvaluationsNotes.rubriqueId, note: collesEvaluationsNotes.note })
      .from(collesEvaluationsNotes)
      .where(inArray(collesEvaluationsNotes.evaluationId, lisibles.map((l) => l.id))),
    base
      .select({ id: grilleColles.id, matiereId: grilleColles.matiereId, libelle: grilleColles.libelle, maximum: grilleColles.maximum })
      .from(grilleColles)
      .where(eq(grilleColles.annee, annee))
      .orderBy(asc(grilleColles.matiereId), asc(grilleColles.rang)),
    // Les planches de l'élève, seulement pour les colles dont l'énoncé se montre.
    lisibles.some((l) => l.vu.enonce)
      ? base
          .select({ creneauId: collesPlanches.creneauId, semaine: collesPlanches.semaine, mode: collesPlanches.mode, source: collesPlanches.source, fichierNom: collesPlanches.fichierNom, fichier: collesPlanches.fichier })
          .from(collesPlanches)
          .where(and(eq(collesPlanches.eleveId, eleveId), inArray(collesPlanches.creneauId, lisibles.filter((l) => l.vu.enonce).map((l) => l.creneauId))))
      : []
  ]);

  const inclusDe = await fichiersInclus(base, planches);
  return lisibles
    .map((l) => {
      const rubriques = grille.filter((g) => g.matiereId === l.matiereId);
      const siennes = notes.filter((n) => n.evaluationId === l.id);
      const lues = rubriques.flatMap((g) => {
        const n = siennes.find((x) => x.rubriqueId === g.id);
        return n ? [{ libelle: g.libelle, maximum: Number(g.maximum), note: Number(n.note) }] : [];
      });
      const planche = l.vu.enonce ? planches.find((p) => p.creneauId === l.creneauId && p.semaine === l.semaine) : undefined;
      return {
        id: l.id,
        seanceId: l.seanceId,
        jour: l.debut.slice(0, 10),
        nature: l.nature,
        matiereId: l.matiereId as string,
        matiere: l.matiere,
        colleur: l.colleurNom ? nomAffiche(l.colleurPrenom ?? '', l.colleurNom) : null,
        rubriques: lues,
        note: Math.round(lues.reduce((s, r) => s + r.note, 0) * 100) / 100,
        bareme: rubriques.reduce((s, g) => s + Number(g.maximum), 0),
        observations: l.observations,
        complet: l.rapportEnvoyeLe !== null,
        enonce: planche ? { mode: planche.mode, source: planche.source, fichierNom: planche.fichierNom, fichier: planche.fichier, inclus: inclusDe(planche) } : null,
        // Une fiche qui n'est pas entière n'est le rapport de rien.
        entiere: lues.length === rubriques.length && rubriques.length > 0
      };
    })
    .filter((r) => r.entiere)
    .map(({ entiere: _, ...r }) => r)
    .sort((a, b) => b.jour.localeCompare(a.jour));
}
