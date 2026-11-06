import { and, eq, gt } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { session as sessions, user } from '@/db/schema/identite';
import { personnes } from '@/db/schema';
import { nomAffiche } from '@/lib/sis/noms';
import { lireLeChampRole, type RoleDuCentre } from '@/lib/identite/roles';
import { jetonAuNomDe } from '@/lib/identite/jeton';
import { stalwartInterne } from '@/lib/identite/mode';
import type { WopiJmapContext } from '@/lib/wopi/files';

/**
 * **Le porteur d'un document ouvert dans l'éditeur** (chantier 0.50, lot 1).
 *
 * Sous l'identité du socle (0.15), la clé de *Files* est un jeton de quinze
 * minutes ; le laissez-passer WOPI en dure six. Il ne porte donc plus la
 * clé, mais **qui** : à chaque appel de l'éditeur, le socle relit le compte
 * et signe un jeton frais. Un compte fermé ou qui a perdu son rôle cesse
 * d'écrire au prochain enregistrement, sans attendre la fin du laissez-passer.
 */

/** Qui a l'éditeur de documents (Sadik, 11 oct. : le stockage). */
export const ROLES_DE_LA_BUREAUTIQUE: ReadonlySet<RoleDuCentre> = new Set(['tutor', 'staff', 'superStaff']);

export interface Porteur {
  roles: readonly string[];
  /** Un compte fermé du socle. */
  ferme: boolean;
  /** En *voir comme* (0.16) : on regarde, on n'écrit pas au nom d'un autre. */
  regarde: boolean;
}

/**
 * **Ce que le porteur peut** sur un document, `modifiable` étant ce que
 * *Files* lui accorde (son partage). Pur.
 *
 * - `bureautique` : il a l'éditeur — *Files* le lui montre, il crée et
 *   écrit (Sadik, 11 oct. : le stockage) ;
 * - `ouvrir` : **tout compte ouvert lit en lecture seule** un document qu'il
 *   lit déjà (Sadik, 6 nov. : les .docx et .pptx d'une publication, pour
 *   tous ceux qui y ont accès) — lire ne pèse pas sur le stockage, et
 *   Stalwart dit toujours ce qu'il lit ;
 * - `ecrire` : la bureautique, le partage qui le permet, et pas en *voir
 *   comme*.
 */
export function droitsDuPorteur(porteur: Porteur, modifiable: boolean): { ouvrir: boolean; ecrire: boolean; bureautique: boolean } {
  const ouvrir = !porteur.ferme;
  const bureautique = ouvrir && porteur.roles.some((r) => ROLES_DE_LA_BUREAUTIQUE.has(r as RoleDuCentre));
  return { ouvrir, bureautique, ecrire: bureautique && modifiable && !porteur.regarde };
}

/** Le compte du socle derrière un laissez-passer ; `null` s'il n'existe plus. */
export async function lireLePorteur(sujet: string): Promise<{ adresse: string; roles: RoleDuCentre[]; ferme: boolean } | null> {
  const [ligne] = await baseSis().select({ email: user.email, role: user.role, banned: user.banned }).from(user).where(eq(user.id, sujet)).limit(1);
  if (!ligne) return null;
  return { adresse: ligne.email, roles: lireLeChampRole(ligne.role), ferme: !!ligne.banned };
}

/**
 * **La session qui a ouvert le document vit-elle encore ?** (0.41, lot 4 —
 * transposé de l'amont 204cd099.) Se déconnecter efface la session : sur un
 * poste de salle, l'éditeur resté ouvert, ou retrouvé par l'historique du
 * navigateur, n'écrit plus au nom de qui est parti.
 */
export async function sessionVivante(id: string): Promise<boolean> {
  const [ligne] = await baseSis()
    .select({ id: sessions.id })
    .from(sessions)
    .where(and(eq(sessions.id, id), gt(sessions.expiresAt, new Date())))
    .limit(1);
  return !!ligne;
}

/** La clé de *Files* du porteur, signée pour cet appel-ci. */
export async function contexteDuPorteur(adresse: string, sujet: string): Promise<WopiJmapContext> {
  const { jeton } = await jetonAuNomDe(adresse, sujet);
  return { serverUrl: stalwartInterne(), authHeader: `Bearer ${jeton}`, trusted: true };
}

/**
 * **Le porteur de la session du navigateur** : son compte, ses rôles, le
 * *voir comme*. `null` hors session du socle.
 */
export async function porteurDeLaSession(headers: Headers): Promise<({ sujet: string; adresse: string; session: string } & Porteur) | null> {
  const { identite } = await import('@/lib/identite/auth');
  const session = await identite().api.getSession({ headers });
  if (!session?.user?.email) return null;
  const compte = await lireLePorteur(session.user.id);
  if (!compte) return null;
  return {
    sujet: session.user.id,
    session: session.session.id,
    adresse: compte.adresse,
    roles: compte.roles,
    ferme: compte.ferme,
    regarde: !!(session.session as { impersonatedBy?: string | null }).impersonatedBy
  };
}

/** Le nom qu'OnlyOffice montre aux autres éditeurs d'un document ; l'adresse, faute de mieux. */
export async function nomDeLAdresse(adresse: string): Promise<string> {
  const [p] = await baseSis().select({ prenom: personnes.prenom, nom: personnes.nom }).from(personnes).where(eq(personnes.email, adresse.toLowerCase())).limit(1);
  return p ? nomAffiche(p.prenom, p.nom) : adresse;
}
