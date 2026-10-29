/**
 * **Le mot de passe à changer** (chantier 0.15.7) — la marque d'un compte
 * posé à la main : tant qu'elle est là, le socle mène le compte à
 * *Paramètres › Sécurité* ; le changement réussi la retire (crochet `after`
 * de `lib/identite/auth.ts`).
 */
import { eq } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { motsDePasseAChanger } from '@/db/schema/identite';

export async function marquer(userId: string): Promise<void> {
  await baseSis().insert(motsDePasseAChanger).values({ userId }).onConflictDoNothing();
}

export async function lever(userId: string): Promise<void> {
  await baseSis().delete(motsDePasseAChanger).where(eq(motsDePasseAChanger.userId, userId));
}

export async function estAChanger(userId: string): Promise<boolean> {
  const [l] = await baseSis().select({ id: motsDePasseAChanger.userId }).from(motsDePasseAChanger).where(eq(motsDePasseAChanger.userId, userId)).limit(1);
  return !!l;
}
