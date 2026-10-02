/**
 * **L'accord d'assistance** (chantier 0.16, lot 6) — la personne ouvre
 * elle-même l'accès, pour une durée (une heure par défaut, un jour au plus),
 * et peut le retirer. Tant qu'il court, l'admin peut « voir comme » elle,
 * jusqu'à son échéance ; le retrait ferme aussitôt les sessions ouvertes sur
 * elle.
 */
import { and, desc, eq, gt, inArray, isNotNull, isNull } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { assistances, session, user } from '@/db/schema/identite';

export const DUREES_D_ASSISTANCE = [1, 4, 24] as const;
export const DUREE_MAXIMALE_HEURES = 24;

/** La durée demandée, en heures, ramenée aux bornes. Pur. */
export function dureeDeLAccord(heures: unknown): number {
  const n = Math.floor(Number(heures));
  if (!Number.isFinite(n) || n < 1) return 1;
  return Math.min(n, DUREE_MAXIMALE_HEURES);
}

/** L'accord qui court pour ce compte, s'il y en a un. */
export async function accordDe(userId: string, maintenant = new Date()) {
  const [a] = await baseSis()
    .select({ id: assistances.id, ouvertLe: assistances.ouvertLe, echeance: assistances.echeance })
    .from(assistances)
    .where(and(eq(assistances.userId, userId), isNull(assistances.retireLe), gt(assistances.echeance, maintenant)))
    .orderBy(desc(assistances.echeance))
    .limit(1);
  return a ?? null;
}

/** Par l'adresse : ce que le greffon « voir comme » demande avant d'ouvrir. */
export async function accordOuvert(adresse: string): Promise<{ echeance: Date } | null> {
  const [u] = await baseSis().select({ id: user.id }).from(user).where(eq(user.email, adresse.toLowerCase())).limit(1);
  return u ? accordDe(u.id) : null;
}

/** Ouvre un accord ; celui qui courait se referme. */
export async function ouvrirLAccord(userId: string, heures: number, maintenant = new Date()) {
  const echeance = new Date(maintenant.getTime() + dureeDeLAccord(heures) * 3600_000);
  await baseSis().transaction(async (tx) => {
    await tx.update(assistances).set({ retireLe: maintenant }).where(and(eq(assistances.userId, userId), isNull(assistances.retireLe)));
    await tx.insert(assistances).values({ id: crypto.randomUUID(), userId, ouvertLe: maintenant, echeance });
  });
  return { echeance };
}

/**
 * Retire l'accord, et ferme les sessions ouvertes sur ce compte par qui le
 * regardait. Rend les adresses de ceux dont la session s'est fermée.
 */
export async function retirerLAccord(userId: string, maintenant = new Date()): Promise<string[]> {
  const base = baseSis();
  await base.update(assistances).set({ retireLe: maintenant }).where(and(eq(assistances.userId, userId), isNull(assistances.retireLe)));
  const fermees = await base
    .delete(session)
    .where(and(eq(session.userId, userId), isNotNull(session.impersonatedBy)))
    .returning({ par: session.impersonatedBy });
  const ids = [...new Set(fermees.map((f) => f.par).filter((p): p is string => !!p))];
  if (!ids.length) return [];
  return (await base.select({ email: user.email }).from(user).where(inArray(user.id, ids))).map((u) => u.email);
}
