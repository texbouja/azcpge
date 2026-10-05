/**
 * **Le mot de passe oublié** (chantier 0.15.3) — le lien que Better Auth
 * tire à la demande de la personne, envoyé par le socle.
 *
 * - **À l'adresse personnelle** : la boîte du centre est précisément ce que
 *   la personne ne peut plus ouvrir.
 * - **Depuis le compte des tâches** (`TACHES_COMPTE`) : personne n'est
 *   connecté pour expédier, et la demande n'a rien à faire dans les messages
 *   envoyés de quiconque.
 * - **Rien ne se dit à qui demande** : adresse inconnue, sans adresse
 *   personnelle, envoi freiné ou échoué, la réponse de Better Auth est la
 *   même. Le journal d'application garde la cause.
 * - **Un envoi toutes les dix minutes au plus par compte** : la demande
 *   répétée ne remplit pas la boîte de la personne.
 */
import { and, eq, gt, like, sql } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { personnes } from '@/db/schema';
import { verification } from '@/db/schema/identite';
import { jetonAuNomDe } from '@/lib/identite/jeton';
import { stalwartInterne, urlDuSocle } from '@/lib/identite/mode';
import { expedierCourrier } from '@/lib/sis/courrier';
import { noter } from '@/lib/sis/evenements';
import { tracer } from '@/lib/sis/trace';
import { logger } from '@/lib/logger';

/** Durée de validité du lien, en secondes : le temps d'aller relever sa boîte. */
export const DUREE_DU_LIEN_D_OUBLI = 3600;
/** L'intervalle sous lequel une nouvelle demande ne renvoie rien, en minutes. */
const FREIN_MINUTES = 10;

/**
 * La langue de la page de connexion d'où vient la demande : Better Auth la
 * rend dans le `callbackURL` de son adresse (`redirectTo`).
 */
export function langueDuRetour(url: string): 'fr' | 'en' {
  try {
    const retour = new URL(url).searchParams.get('callbackURL') ?? '';
    return /^\/en(\/|$)/.test(retour) ? 'en' : 'fr';
  } catch {
    return 'fr';
  }
}

/** Le lien vers la page qui pose le mot de passe — celle de l'invitation. */
export const lienDOubli = (jeton: string, langue: string) => `${urlDuSocle()}/${langue}/invitation?jeton=${encodeURIComponent(jeton)}&oubli=1`;

export function courrierDOubli(d: { prenom: string; adresse: string; lien: string }): { sujet: string; corps: string } {
  return {
    sujet: `Nouveau mot de passe — ${d.adresse.split('@')[1] ?? 'votre centre'}`,
    corps:
      `Bonjour ${d.prenom},\n\n` +
      `Un nouveau mot de passe a été demandé pour ${d.adresse}.\n\n` +
      `Choisir un nouveau mot de passe : ${d.lien}\n\n` +
      `Ce lien sert une fois, pendant une heure. Si vous n'avez rien demandé, ignorez ce message : ` +
      `votre mot de passe actuel reste valable.\n`
  };
}

export async function envoyerLeLienDOubli(utilisateur: { id: string; email: string }, jeton: string, url: string): Promise<void> {
  const adresse = utilisateur.email.trim().toLowerCase();
  try {
    const base = baseSis();
    const [personne] = await base
      .select({ id: personnes.id, prenom: personnes.prenom, mailSecondaire: personnes.mailSecondaire })
      .from(personnes)
      .where(and(sql`lower(${personnes.email}) = ${adresse}`, eq(personnes.demonstration, false)))
      .limit(1);
    if (!personne?.mailSecondaire) {
      logger.info('Identité : mot de passe oublié, sans adresse personnelle', { adresse });
      return;
    }

    // Better Auth vient de tirer celui-ci : un autre, récent, freine l'envoi.
    const [{ recents }] = await base
      .select({ recents: sql<number>`count(*)::int` })
      .from(verification)
      .where(
        and(
          eq(verification.value, utilisateur.id),
          like(verification.identifier, 'reset-password:%'),
          gt(verification.createdAt, sql`now() - make_interval(mins => ${FREIN_MINUTES})`)
        )
      );
    if (recents > 1) {
      // Le jeton tiré pour rien ne reste pas en base : il ne part nulle part.
      await base.delete(verification).where(eq(verification.identifier, `reset-password:${jeton}`));
      logger.info('Identité : mot de passe oublié, demande freinée', { adresse });
      return;
    }

    const compte = process.env.TACHES_COMPTE?.trim();
    if (!compte) {
      logger.error('Identité : mot de passe oublié, TACHES_COMPTE manque — rien n’est parti', { adresse });
      return;
    }
    const { jeton: jwt } = await jetonAuNomDe(compte, 'mot-de-passe-oublie');
    const creds = { serverUrl: stalwartInterne(), authHeader: `Bearer ${jwt}`, username: compte, hasSessionCookie: false, slot: 0, trusted: true };
    const lien = lienDOubli(jeton, langueDuRetour(url));
    await expedierCourrier(creds, { destinataire: personne.mailSecondaire, ...courrierDOubli({ prenom: personne.prenom, adresse, lien }) });

    await tracer({ sujet: adresse, role: 'service', genre: 'ecriture', objet: 'mot_de_passe_oublie', objetId: personne.id, detail: 'lien envoyé à l’adresse personnelle' });
    await noter(base, { sorte: 'reinitialisation', acteur: adresse, objet: 'personne', objetId: personne.id, donnees: { par: 'personne' } });
  } catch (error) {
    logger.error('Identité : le lien du mot de passe oublié n’est pas parti', { adresse, error: error instanceof Error ? error.message : 'inconnu' });
  }
}
