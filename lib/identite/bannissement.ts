/**
 * **Le bannissement par adresse, à la connexion du socle** (chantier 0.15,
 * lot 12 ; plan § 5).
 *
 * Stalwart ne voit plus de mot de passe : la force brute se joue ici. Les
 * seuils sont les siens (`Security`, « authentication failure ban ») : cent
 * échecs en un jour bannissent l'adresse un jour. L'adresse est celle que
 * nginx pose (`X-Real-IP`), jamais une que le client annonce.
 *
 * Tout le temps se compte dans la base (`now()`, intervalles) : aucune heure
 * ne se calcule ici.
 */
import { and, eq, gt, sql } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { adresses } from '@/db/schema/identite';
import { logger } from '@/lib/logger';

export const ECHECS_AVANT_BANNISSEMENT = 100;

/** Les routes où l'on s'essaie à entrer — celles qui comptent et que le bannissement ferme. */
export const ROUTES_D_ENTREE = new Set([
  '/sign-in/email',
  '/two-factor/verify-totp',
  '/two-factor/verify-backup-code',
  '/passkey/verify-authentication',
  '/reset-password',
]);

export async function estBannie(adresse: string): Promise<boolean> {
  const [ligne] = await baseSis()
    .select({ adresse: adresses.adresse })
    .from(adresses)
    .where(and(eq(adresses.adresse, adresse), gt(adresses.bannieJusqua, sql`now()`)))
    .limit(1);
  return !!ligne;
}

/** Compte un échec ; le centième du jour bannit l'adresse un jour. */
export async function noterUnEchec(adresse: string): Promise<void> {
  // Une fenêtre d'un jour : au-delà, le compte repart de un.
  const perime = sql`${adresses.depuis} < now() - interval '1 day'`;
  const compte = sql`CASE WHEN ${perime} THEN 1 ELSE ${adresses.echecs} + 1 END`;
  const [ligne] = await baseSis()
    .insert(adresses)
    .values({ adresse, echecs: 1 })
    .onConflictDoUpdate({
      target: adresses.adresse,
      set: {
        echecs: compte,
        depuis: sql`CASE WHEN ${perime} THEN now() ELSE ${adresses.depuis} END`,
        bannieJusqua: sql`CASE WHEN ${compte} >= ${ECHECS_AVANT_BANNISSEMENT} THEN now() + interval '1 day' ELSE ${adresses.bannieJusqua} END`,
      },
    })
    .returning({ echecs: adresses.echecs });
  if (ligne?.echecs === ECHECS_AVANT_BANNISSEMENT) {
    logger.warn('identité : une adresse est bannie un jour', { adresse, echecs: ligne.echecs });
  }
}
