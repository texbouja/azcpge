/**
 * **Le bannissement par adresse, à la connexion du socle** (chantier 0.15,
 * lot 12 ; plan § 5).
 *
 * Stalwart ne voit plus de mot de passe : la force brute se joue ici.
 * **Vingt échecs en une heure bannissent l'adresse un jour** ; **dix échecs
 * en une heure sur un même compte**, de toutes adresses, ferment sa
 * connexion par mot de passe un quart d'heure (0.15.2, Sadik, 4 oct.) — le
 * second freine l'attaque répartie que le premier ne voit pas. Le compte
 * reste ouvert par clé d'accès et par Google : une attaque ne tient
 * personne dehors. L'adresse est celle que nginx pose (`X-Real-IP`), jamais
 * une que le client annonce.
 *
 * Tout le temps se compte dans la base (`now()`, intervalles) : aucune heure
 * ne se calcule ici.
 */
import { and, eq, gt, sql } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { adresses, comptesFreines } from '@/db/schema/identite';
import { logger } from '@/lib/logger';

export const ECHECS_AVANT_BANNISSEMENT = 20;
export const ECHECS_AVANT_FREIN = 10;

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

/** Compte un échec ; le vingtième de l'heure bannit l'adresse un jour. */
export async function noterUnEchec(adresse: string): Promise<void> {
  // Une fenêtre d'une heure : au-delà, le compte repart de un.
  const perime = sql`${adresses.depuis} < now() - interval '1 hour'`;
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

export async function estFreine(email: string): Promise<boolean> {
  const [ligne] = await baseSis()
    .select({ email: comptesFreines.email })
    .from(comptesFreines)
    .where(and(eq(comptesFreines.email, email.trim().toLowerCase()), gt(comptesFreines.fermeJusqua, sql`now()`)))
    .limit(1);
  return !!ligne;
}

/** Compte un échec du compte ; le dixième de l'heure ferme son mot de passe un quart d'heure. */
export async function noterUnEchecDuCompte(email: string): Promise<void> {
  const perime = sql`${comptesFreines.depuis} < now() - interval '1 hour'`;
  const compte = sql`CASE WHEN ${perime} THEN 1 ELSE ${comptesFreines.echecs} + 1 END`;
  const [ligne] = await baseSis()
    .insert(comptesFreines)
    .values({ email: email.trim().toLowerCase(), echecs: 1 })
    .onConflictDoUpdate({
      target: comptesFreines.email,
      set: {
        echecs: compte,
        depuis: sql`CASE WHEN ${perime} THEN now() ELSE ${comptesFreines.depuis} END`,
        fermeJusqua: sql`CASE WHEN ${compte} >= ${ECHECS_AVANT_FREIN} THEN now() + interval '15 minutes' ELSE ${comptesFreines.fermeJusqua} END`,
      },
    })
    .returning({ echecs: comptesFreines.echecs });
  if (ligne?.echecs === ECHECS_AVANT_FREIN) {
    logger.warn('identité : un compte est freiné un quart d\'heure', { echecs: ligne.echecs });
  }
}
