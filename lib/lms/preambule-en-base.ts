import { eq } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { parametres } from '@/db/schema';
import { lesCommandes, PREAMBULE_PAR_DEFAUT, type Commande } from '@/lib/lms/preambule';

type Base = ReturnType<typeof baseSis>;

/**
 * **Le préambule KaTeX du centre, en base** (0.32.11) — dans `parametres`
 * sous `preambule` : la liste des commandes. Rien de gardé : le préambule
 * par défaut ; une liste vide reste vide.
 */
const CLE = 'preambule';

export async function lireLePreambule(base: Base): Promise<Commande[]> {
  const [l] = await base.select({ valeur: parametres.valeur }).from(parametres).where(eq(parametres.cle, CLE)).limit(1);
  if (!l) return [...PREAMBULE_PAR_DEFAUT];
  try {
    return lesCommandes(JSON.parse(l.valeur)) ?? [...PREAMBULE_PAR_DEFAUT];
  } catch {
    return [...PREAMBULE_PAR_DEFAUT];
  }
}

/** Écrit un préambule déjà jugé recevable (`refusDuPreambule`). */
export async function ecrireLePreambule(base: Base, commandes: readonly Commande[], par: string): Promise<void> {
  const valeur = JSON.stringify(commandes.map(({ nom, corps }) => ({ nom, corps })));
  await base
    .insert(parametres)
    .values({ cle: CLE, valeur, modifiePar: par })
    .onConflictDoUpdate({ target: parametres.cle, set: { valeur, modifiePar: par, modifieLe: new Date() } });
}
