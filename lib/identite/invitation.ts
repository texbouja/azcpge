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
const DUREE_D_INVITATION = JOURS_D_INVITATION * 24 * 3600 * 1000;
/** Un lien émis depuis moins d'une heure se renvoie tel quel. */
const REUTILISABLE_PENDANT = 3600 * 1000;

const lienDuJeton = (jeton: string, langue: string) => `${urlDuSocle()}/${langue}/invitation?jeton=${jeton}`;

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

  // **Relancer dans l'heure renvoie le même lien** (0.15.4) : un envoi lent
  // relancé, ou deux expéditeurs à la fois, ne périment plus le premier
  // courrier — l'élève ouvre l'un ou l'autre, c'est le même lien.
  const vivants = await ctx.adapter.findMany<{ identifier: string; expiresAt: Date }>({
    model: 'verification',
    where: [
      { field: 'value', value: utilisateurId },
      { field: 'identifier', operator: 'starts_with', value: 'reset-password:' }
    ]
  });
  const recent = vivants.find((v) => new Date(v.expiresAt).getTime() > Date.now() + DUREE_D_INVITATION - REUTILISABLE_PENDANT);
  if (recent) return lienDuJeton(recent.identifier.slice('reset-password:'.length), langue);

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
    expiresAt: new Date(Date.now() + DUREE_D_INVITATION),
  });

  return lienDuJeton(jeton, langue);
}
