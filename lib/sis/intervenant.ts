import { and, eq } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { personnes } from '@/db/schema';
import { comportementsEnBase } from '@/lib/sis/natures-en-base';

type Base = ReturnType<typeof baseSis>;


/**
 * **L'intervenant d'une règle**, lu et vérifié : un enseignant du centre, et
 * pour une nature qui l'admet ; ailleurs, il n'y en a pas. `undefined` dans
 * la requête : celui d'avant. Rend l'identifiant, `null`, ou un refus.
 */
export async function lIntervenant(base: Base, brut: unknown, type: string, avant: string | null = null): Promise<{ ok: true; id: string | null } | { ok: false }> {
  // Les natures qui l'admettent, réglées par la direction (0.03.10).
  if (!(await comportementsEnBase(base)).intervenant.has(type)) return { ok: true, id: null };
  if (brut === undefined) return { ok: true, id: avant };
  const id = typeof brut === 'string' ? brut.trim() : '';
  if (!id) return { ok: true, id: null };
  const [p] = await base.select({ id: personnes.id }).from(personnes).where(and(eq(personnes.id, id), eq(personnes.statut, 'enseignant'))).limit(1);
  return p ? { ok: true, id: p.id } : { ok: false };
}
