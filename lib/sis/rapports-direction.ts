import { and, asc, eq, gte, inArray, lt, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import type { baseSis } from '@/db/client';
import { fichiersInclus, type FichierInclus } from '@/lib/lms/enonces';
import { classes, cohortes, collesClotures, collesEvaluations, collesEvaluationsNotes, collesPlanches, grilleColles, matieres, personnes, seances } from '@/db/schema';
import { nomAffiche } from '@/lib/sis/noms';
import { jourDecale } from '@/lib/sis/recurrence';
import type { NatureDeColloscope } from '@/lib/sis/natures';

type Base = ReturnType<typeof baseSis>;

/**
 * **Les rapports de colle, pour la direction** (chantier 0.22.2, lot 6) —
 * une carte par élève et par colle, dès que la tenue de la colle est validée
 * (sa clôture, ou le délai de 24 h passé), **énoncé compris** : la
 * direction n'attend pas la fin de la semaine.
 *
 * Le filtre se tient au serveur : une année de rapports ne se charge pas
 * d'un bloc. Les valeurs proposées sont celles de la période entière.
 *
 * Les colles et les simulations se lisent à part (0.33.1) : la nature de la
 * séance les sépare.
 */
export const CRITERES = ['matiere', 'niveau', 'classe', 'colleur', 'eleve'] as const;
export type CritereDeRapport = (typeof CRITERES)[number];
export interface FiltreDeRapport {
  critere: CritereDeRapport;
  valeur: string;
}

export const estUnCritere = (c: string): c is CritereDeRapport => (CRITERES as readonly string[]).includes(c);

/** Ce que l'écran montre d'un coup ; au-delà, il demande de resserrer le filtre. */
export const LIMITE_ECRAN = 300;

/**
 * **Ce qu'une impression compose d'un coup** (lot 7). Mesuré le 3 oct. :
 * 13 ms par rapport composé (200 en 2,6 s, 2,2 Mo) ; ce qui pèse, ce sont les
 * énoncés déposés, relus un à un. Au-delà, l'écran demande de resserrer.
 */
export const LIMITE_IMPRESSION = 500;

/** `critere:valeur`, tels que l'écran les envoie ; un critère inconnu est ignoré. Pur. */
export function lireLesFiltres(brut: string[]): FiltreDeRapport[] {
  return brut.flatMap((f) => {
    const i = f.indexOf(':');
    const critere = f.slice(0, i);
    return i > 0 && estUnCritere(critere) ? [{ critere, valeur: f.slice(i + 1) }] : [];
  });
}

export interface RapportDeDirection {
  id: string;
  /** La séance : son dépôt donne les fichiers que l'énoncé inclut (0.22.9). */
  creneauId: string;
  semaine: string;
  jour: string;
  /** Heures murales de la colle : l'en-tête du rapport imprimé. */
  debut: string;
  fin: string;
  salle: string | null;
  groupe: string | null;
  annee: string;
  nature: string;
  classe: string;
  niveau: string;
  eleve: string;
  matiere: string;
  colleur: string | null;
  rubriques: Array<{ libelle: string; maximum: number; note: number }>;
  note: number;
  bareme: number;
  observations: string | null;
  /** L'énoncé, et les fichiers du dépôt qu'il inclut (0.22.9). */
  enonce: { mode: string; source: string | null; inclus: FichierInclus[] } | null;
}

/** Deux critères différents se cumulent ; deux valeurs d'un même critère s'additionnent. Pur. */
export function retenu(valeursDe: (c: CritereDeRapport) => string[], filtres: FiltreDeRapport[]): boolean {
  const parCritere = new Map<CritereDeRapport, string[]>();
  for (const f of filtres) parCritere.set(f.critere, [...(parCritere.get(f.critere) ?? []), f.valeur]);
  return [...parCritere].every(([critere, valeurs]) => valeursDe(critere).some((v) => valeurs.includes(v)));
}

/**
 * `du`, `au` : jours muraux, `au` compris ; `nature` : colle ou simulation ;
 * `maintenant` : l'heure murale du centre. `limite` : combien de cartes au plus — `total` dit combien le
 * filtre en retient.
 */
export async function rapportsDeLaDirection(
  base: Base,
  { du, au, nature, filtres, maintenant, limite }: { du: string; au: string; nature: NatureDeColloscope; filtres: FiltreDeRapport[]; maintenant: string; limite: number }
): Promise<{ valeurs: FiltreDeRapport[]; total: number; rapports: RapportDeDirection[] }> {
  const colleur = alias(personnes, 'colleur');
  const eleve = alias(personnes, 'eleve');
  const lignes = await base
    .selectDistinctOn([collesEvaluations.id], {
      id: collesEvaluations.id,
      creneauId: collesEvaluations.creneauId,
      semaine: collesEvaluations.semaine,
      eleveId: collesEvaluations.eleveId,
      observations: collesEvaluations.observations,
      debut: seances.debut,
      fin: seances.fin,
      salle: seances.salle,
      groupe: cohortes.nom,
      nature: seances.type,
      annee: seances.annee,
      classe: classes.nom,
      niveau: classes.niveau,
      matiereId: seances.matiereId,
      matiere: matieres.nom,
      colleurNom: colleur.nom,
      colleurPrenom: colleur.prenom,
      eleveNom: eleve.nom,
      elevePrenom: eleve.prenom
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
    .innerJoin(classes, eq(classes.id, seances.classeId))
    .innerJoin(matieres, eq(matieres.id, seances.matiereId))
    .innerJoin(eleve, eq(eleve.id, collesEvaluations.eleveId))
    .leftJoin(colleur, eq(colleur.id, seances.colleurId))
    .leftJoin(cohortes, eq(cohortes.id, seances.cohorteId))
    .leftJoin(collesClotures, and(eq(collesClotures.creneauId, collesEvaluations.creneauId), eq(collesClotures.semaine, collesEvaluations.semaine)))
    .where(
      and(
        gte(seances.debut, `${du}T00:00:00`),
        lt(seances.debut, `${jourDecale(au, 1)}T00:00:00`),
        eq(seances.type, nature),
        // La démonstration n'entre dans aucun écran réel (0.16).
        eq(classes.demonstration, false),
        // La tenue validée : la clôture, ou le délai de 24 h passé (0.22, lot 7.1).
        sql`(${collesClotures.creneauId} IS NOT NULL OR ${seances.fin} + interval '24 hours' <= ${maintenant.replace('T', ' ')}::timestamp)`
      )
    )
    .orderBy(asc(collesEvaluations.id));

  const enMots = lignes.map((l) => ({
    ...l,
    colleur: l.colleurNom ? nomAffiche(l.colleurPrenom ?? '', l.colleurNom) : null,
    eleve: nomAffiche(l.elevePrenom, l.eleveNom)
  }));
  const valeursDe = (l: (typeof enMots)[number], c: CritereDeRapport): string[] =>
    c === 'matiere' ? [l.matiere] : c === 'niveau' ? [l.niveau] : c === 'classe' ? [l.classe] : c === 'colleur' ? (l.colleur ? [l.colleur] : []) : [l.eleve];

  const vues = new Set<string>();
  const valeurs: FiltreDeRapport[] = [];
  for (const l of enMots)
    for (const critere of CRITERES)
      for (const valeur of valeursDe(l, critere))
        if (!vues.has(`${critere}|${valeur}`)) {
          vues.add(`${critere}|${valeur}`);
          valeurs.push({ critere, valeur });
        }

  const retenues = enMots
    .filter((l) => retenu((c) => valeursDe(l, c), filtres))
    .sort((a, b) => b.debut.localeCompare(a.debut) || a.classe.localeCompare(b.classe, 'fr', { numeric: true }) || a.eleve.localeCompare(b.eleve, 'fr'));
  const montrees = retenues.slice(0, limite);
  if (!montrees.length) return { valeurs, total: retenues.length, rapports: [] };

  const annees = [...new Set(montrees.map((l) => l.annee))];
  const [notes, grille, planches] = await Promise.all([
    base
      .select({ evaluationId: collesEvaluationsNotes.evaluationId, rubriqueId: collesEvaluationsNotes.rubriqueId, note: collesEvaluationsNotes.note })
      .from(collesEvaluationsNotes)
      .where(inArray(collesEvaluationsNotes.evaluationId, montrees.map((l) => l.id))),
    base
      .select({ id: grilleColles.id, annee: grilleColles.annee, matiereId: grilleColles.matiereId, libelle: grilleColles.libelle, maximum: grilleColles.maximum })
      .from(grilleColles)
      .where(inArray(grilleColles.annee, annees))
      .orderBy(asc(grilleColles.matiereId), asc(grilleColles.rang)),
    base
      .select({ creneauId: collesPlanches.creneauId, semaine: collesPlanches.semaine, eleveId: collesPlanches.eleveId, mode: collesPlanches.mode, source: collesPlanches.source })
      .from(collesPlanches)
      .where(inArray(collesPlanches.creneauId, [...new Set(montrees.map((l) => l.creneauId))]))
  ]);

  const inclusDe = await fichiersInclus(base, planches);
  const rapports = montrees.map((l) => {
    const rubriques = grille.filter((g) => g.annee === l.annee && g.matiereId === l.matiereId);
    const lues = rubriques.flatMap((g) => {
      const n = notes.find((x) => x.evaluationId === l.id && x.rubriqueId === g.id);
      return n ? [{ libelle: g.libelle, maximum: Number(g.maximum), note: Number(n.note) }] : [];
    });
    const p = planches.find((x) => x.creneauId === l.creneauId && x.semaine === l.semaine && x.eleveId === l.eleveId);
    return {
      id: l.id,
      creneauId: l.creneauId,
      semaine: l.semaine,
      jour: l.debut.slice(0, 10),
      debut: l.debut,
      fin: l.fin,
      salle: l.salle,
      groupe: l.groupe,
      annee: l.annee,
      nature: l.nature,
      classe: l.classe,
      niveau: l.niveau,
      eleve: l.eleve,
      matiere: l.matiere,
      colleur: l.colleur,
      rubriques: lues,
      note: Math.round(lues.reduce((s, r) => s + r.note, 0) * 100) / 100,
      bareme: rubriques.reduce((s, g) => s + Number(g.maximum), 0),
      observations: l.observations,
      enonce: p ? { mode: p.mode, source: p.source, inclus: inclusDe(p) } : null
    };
  });
  return { valeurs, total: retenues.length, rapports };
}
