import { eq } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { parametres } from '@/db/schema';
import { aGarder, lesTypes, type TypeDEncadre } from '@/lib/lms/encadres';

type Base = ReturnType<typeof baseSis>;

/**
 * **Les types d'encadré du centre, en base** (0.32.2) — une règle du centre,
 * dans `parametres` sous `encadres` : le JSON des réglages des types
 * intégrés et des types ajoutés. Rien de gardé : les intégrés.
 */
const CLE = 'encadres';

export async function lireLesEncadres(base: Base): Promise<TypeDEncadre[]> {
  const [l] = await base.select({ valeur: parametres.valeur }).from(parametres).where(eq(parametres.cle, CLE)).limit(1);
  if (!l) return lesTypes(null);
  try {
    return lesTypes(JSON.parse(l.valeur));
  } catch {
    return lesTypes(null);
  }
}

export async function ecrireLesEncadres(base: Base, voulus: unknown, par: string): Promise<TypeDEncadre[]> {
  const types = lesTypes(voulus);
  const valeur = JSON.stringify(aGarder(types));
  await base
    .insert(parametres)
    .values({ cle: CLE, valeur, modifiePar: par })
    .onConflictDoUpdate({ target: parametres.cle, set: { valeur, modifiePar: par, modifieLe: new Date() } });
  return types;
}
