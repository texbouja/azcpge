/**
 * **L'invitation sous l'identité du socle** (chantier 0.15, lot 6).
 *
 * Plus de mot de passe dans un courrier : l'invitation porte un **lien à
 * usage unique**, et la personne choisit le sien. Le lien est un jeton de
 * réinitialisation de Better Auth (`reset-password:<jeton>`), que la page
 * d'invitation consomme par `resetPassword` — qui pose le mot de passe s'il
 * n'y en avait aucun.
 *
 * Inviter réinitialise : un mot de passe déjà posé est retiré, les sessions
 * fermées. « Tous les mots de passe réinitialisés, une invitation pour
 * chacun » (Sadik, 1ᵉʳ oct.) est ce geste, répété.
 */
import { randomBytes } from 'node:crypto';
import { identite } from '@/lib/identite/auth';
import { urlDuSocle } from '@/lib/identite/mode';
import { estDeDemonstration } from '@/lib/identite/voir-comme';

/** Durée de validité d'un lien d'invitation, en jours. */
export const JOURS_D_INVITATION = 7;

/** Le lien d'invitation d'une adresse du centre ; le compte du socle naît s'il manque. */
export async function lienDInvitation(adresse: string, nom: string, langue = 'fr'): Promise<string> {
  // Un compte de démonstration ne s'invite pas : il n'entre que par *Voir comme* (0.22.3).
  if (estDeDemonstration(adresse)) throw new Error('Un compte de démonstration ne s’invite pas.');
  const ctx = await identite().$context;
  const courriel = adresse.trim().toLowerCase();
  const existant = await ctx.internalAdapter.findUserByEmail(courriel, { includeAccounts: true });

  let utilisateurId: string;
  if (existant) {
    utilisateurId = existant.user.id;
    for (const compte of existant.accounts.filter((c) => c.providerId === 'credential')) {
      await ctx.internalAdapter.deleteAccount(compte.id);
    }
    await ctx.internalAdapter.deleteUserSessions(utilisateurId);
  } else {
    const utilisateur = await ctx.internalAdapter.createUser({ email: courriel, name: nom, emailVerified: true }, { method: 'admin' });
    utilisateurId = utilisateur.id;
  }

  // **Relancer annule l'ancien lien** (0.18) : un seul lien vivant par
  // personne, celui du dernier courrier.
  await ctx.adapter.deleteMany({
    model: 'verification',
    where: [
      { field: 'value', value: utilisateurId },
      { field: 'identifier', operator: 'starts_with', value: 'reset-password:' }
    ]
  });

  const jeton = randomBytes(24).toString('base64url');
  await ctx.internalAdapter.createVerificationValue({
    value: utilisateurId,
    identifier: `reset-password:${jeton}`,
    expiresAt: new Date(Date.now() + JOURS_D_INVITATION * 24 * 3600 * 1000),
  });

  return `${urlDuSocle()}/${langue}/invitation?jeton=${jeton}`;
}
