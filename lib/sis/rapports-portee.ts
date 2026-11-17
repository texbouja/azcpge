/**
 * **Qui lit quels rapports de colle** (chantier 0.04.10, lot 4 ; Sadik,
 * 17 nov. 2026) : « le prof d'une classe voit l'écran *Rapports de colle* de
 * sa (ses) matière(s) dans sa (ses) classe(s), y compris les siens. Un
 * colleur sans classe ne le voit pas. »
 *
 * - La direction (`superStaff`) et `admin` : tout (`null`).
 * - Un professeur : les couples (classe, matière) de ses affectations.
 * - Un colleur sans classe : rien (`[]`) — l'écran lui est fermé.
 */
import { and, eq, or, sql, type SQL } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { affectations, collesEvaluations, personnes, seances } from '@/db/schema';

type Base = ReturnType<typeof baseSis>;

export interface PaireDeRapport {
  classeId: string;
  matiereId: string;
}

const DE_LA_DIRECTION = new Set(['superStaff', 'admin']);

export async function pairesDuLecteur(base: Base, adresse: string, roles: string[], annee: string): Promise<PaireDeRapport[] | null> {
  if (roles.some((r) => DE_LA_DIRECTION.has(r))) return null;
  const lignes = await base
    .selectDistinct({ classeId: affectations.classeId, matiereId: affectations.matiereId })
    .from(affectations)
    .innerJoin(personnes, eq(personnes.id, affectations.personneId))
    .where(and(eq(personnes.email, adresse), eq(affectations.annee, annee)));
  return lignes.filter((l): l is PaireDeRapport => !!l.matiereId);
}

/** La condition SQL sur la séance d'un rapport ; `undefined` : aucune limite. */
export function dansLesPaires(paires: PaireDeRapport[] | null): SQL | undefined {
  if (paires === null) return undefined;
  if (!paires.length) return sql`false`;
  return or(...paires.map((p) => and(eq(seances.classeId, p.classeId), eq(seances.matiereId, p.matiereId))));
}

/** Le rapport (une évaluation) est-il d'une colle de ces couples ? */
export async function evaluationDansLesPaires(base: Base, evaluationId: string, paires: PaireDeRapport[]): Promise<boolean> {
  if (!paires.length) return false;
  const [ligne] = await base
    .select({ id: collesEvaluations.id })
    .from(collesEvaluations)
    .innerJoin(
      seances,
      and(
        eq(seances.creneauColleId, collesEvaluations.creneauId),
        sql`${seances.debut} >= ${collesEvaluations.semaine}::timestamp`,
        sql`${seances.debut} < ${collesEvaluations.semaine}::timestamp + interval '7 days'`
      )
    )
    .where(and(eq(collesEvaluations.id, evaluationId), dansLesPaires(paires)))
    .limit(1);
  return !!ligne;
}
