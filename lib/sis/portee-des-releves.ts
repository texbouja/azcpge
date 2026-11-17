/**
 * **La portée des relevés** (chantier 0.04.10, Sadik, 17 nov. 2026) — ce que
 * *Relevés de l'écrit* et *Relevés de colles* montrent à qui les ouvre.
 *
 * - Qui tient le temps (scolarité, direction) : toutes les classes.
 * - **Un professeur voit les relevés de toutes les classes où il intervient**
 *   — par ses cours, ses colles ou ses simulations —, toutes matières : les
 *   professeurs d'une classe forment une équipe (règle 29).
 * - **Un colleur sans classe** (aucune affectation) voit, dans les classes où
 *   il colle, **sa ou ses matières** seulement.
 *
 * La portée générale (`portee.ts`) sert tout le SIS — emploi du temps,
 * absences — et ne bouge pas : celle-ci ne vaut que pour les relevés.
 */
import { and, asc, eq, inArray, isNotNull, or } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { affectations, classes, colloscopes, collesCreneaux, collesLignes, personnes, seances } from '@/db/schema';

type Base = ReturnType<typeof baseSis>;

export interface ClasseDuReleve {
  id: string;
  nom: string;
  niveau: string;
  /** `null` : toutes les matières ; sinon, les seules que la personne y lit. */
  matieres: string[] | null;
}

export interface PorteeDesReleves {
  personneId: string | null;
  toutes: boolean;
  /** Vrai s'il porte au moins une affectation. */
  enseigne: boolean;
  classes: ClasseDuReleve[];
}

export async function porteeDesReleves(base: Base, adresse: string, tientLeTemps: boolean, annee: string): Promise<PorteeDesReleves> {
  const [fiche] = await base.select({ id: personnes.id }).from(personnes).where(eq(personnes.email, adresse)).limit(1);
  const toutesLesClasses = await base
    .select({ id: classes.id, nom: classes.nom, niveau: classes.niveau })
    .from(classes)
    .where(eq(classes.annee, annee))
    .orderBy(asc(classes.nom));

  if (tientLeTemps) return { personneId: fiche?.id ?? null, toutes: true, enseigne: false, classes: toutesLesClasses.map((c) => ({ ...c, matieres: null })) };
  if (!fiche) return { personneId: null, toutes: false, enseigne: false, classes: [] };

  const [cours, colles, creneaux] = await Promise.all([
    base.selectDistinct({ classeId: affectations.classeId }).from(affectations).where(and(eq(affectations.personneId, fiche.id), eq(affectations.annee, annee))),
    // Ce qu'il a tenu : colles, rattrapages, simulations.
    base
      .selectDistinct({ classeId: seances.classeId, matiereId: seances.matiereId })
      .from(seances)
      .where(and(eq(seances.annee, annee), inArray(seances.type, ['colle', 'simulation']), or(eq(seances.colleurId, fiche.id), eq(seances.remplacantId, fiche.id)))),
    // Ce que le colloscope lui confie, tenu ou à venir.
    base
      .selectDistinct({ classeId: colloscopes.classeId, matiereId: collesCreneaux.matiereId })
      .from(collesCreneaux)
      .innerJoin(collesLignes, eq(collesLignes.id, collesCreneaux.ligneId))
      .innerJoin(colloscopes, eq(colloscopes.id, collesLignes.colloscopeId))
      .where(and(eq(collesCreneaux.colleurId, fiche.id), eq(colloscopes.annee, annee), isNotNull(colloscopes.classeId)))
  ]);

  const enseigne = cours.length > 0;
  const parClasse = new Map<string, Set<string> | null>();
  for (const c of cours) parClasse.set(c.classeId, null);
  for (const c of [...colles, ...creneaux]) {
    if (!c.matiereId || !c.classeId) continue;
    // Un professeur lit toute la classe où il intervient ; un colleur sans classe, ses matières.
    if (enseigne) parClasse.set(c.classeId, null);
    else parClasse.set(c.classeId, new Set([...(parClasse.get(c.classeId) ?? []), c.matiereId]));
  }

  return {
    personneId: fiche.id,
    toutes: false,
    enseigne,
    classes: toutesLesClasses
      .filter((c) => parClasse.has(c.id))
      .map((c) => {
        const m = parClasse.get(c.id);
        return { ...c, matieres: m ? [...m].sort() : null };
      })
  };
}

/** La classe dans la portée, et les matières qu'on y lit (`null` : toutes) ; `undefined` : hors portée. */
export function dansLesReleves(p: PorteeDesReleves, classeId: string): ClasseDuReleve | undefined {
  return p.classes.find((c) => c.id === classeId);
}
