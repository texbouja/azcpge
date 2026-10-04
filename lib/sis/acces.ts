/**
 * **Où en est l'accès d'une personne** (chantier 0.18, lot 1) — après son
 * invitation, a-t-elle rejoint la plateforme ?
 *
 * Rien n'est stocké de plus : l'invitation est sur la fiche (`invitee_le`,
 * `invitation_refus`), l'arrivée dans l'identité du socle — la création de sa
 * première façon d'entrer (mot de passe choisi, ou Google lié) —, la dernière
 * connexion dans ses sessions.
 */
import { inArray, max, min, sql } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { account, session, user } from '@/db/schema/identite';
import { JOURS_D_INVITATION } from '@/lib/identite/invitation';
import { jourDuCentre } from '@/lib/sis/horloge';

type Base = ReturnType<typeof baseSis>;

export type EtatDAcces = 'a_inviter' | 'refusee' | 'invitee' | 'expiree' | 'rejoint';

export interface Acces {
  etat: EtatDAcces;
  /** Le jour du centre de l'invitation, ou de l'arrivée pour qui a rejoint. */
  le: string | null;
  /** Le jour du centre de sa dernière connexion. */
  derniereConnexion: string | null;
  /** La cause du refus, telle que le serveur de courrier l'a donnée. */
  cause: string | null;
}

export interface FicheDInvitation {
  etatInvitation: string;
  inviteeLe: Date | null;
  invitationRefus: string | null;
}

/** **L'état, décidé une fois** : l'arrivée l'emporte sur tout le reste. */
export function etatDAcces(
  fiche: FicheDInvitation,
  identite: { rejointLe: Date | null; derniereConnexion: Date | null },
  fuseau: string,
  maintenant: Date
): Acces {
  const jour = (d: Date | null) => (d ? jourDuCentre(d, fuseau) : null);
  const derniereConnexion = jour(identite.derniereConnexion);
  if (identite.rejointLe) return { etat: 'rejoint', le: jour(identite.rejointLe), derniereConnexion, cause: null };
  if (fiche.etatInvitation === 'invitee' && fiche.inviteeLe) {
    const expire = maintenant.getTime() - fiche.inviteeLe.getTime() > JOURS_D_INVITATION * 24 * 3600 * 1000;
    return { etat: expire ? 'expiree' : 'invitee', le: jour(fiche.inviteeLe), derniereConnexion, cause: null };
  }
  if (fiche.invitationRefus) return { etat: 'refusee', le: null, derniereConnexion, cause: fiche.invitationRefus };
  return { etat: 'a_inviter', le: null, derniereConnexion, cause: null };
}

/** L'arrivée et la dernière connexion de chaque adresse, lues dans l'identité. */
export async function arriveesDesAdresses(
  base: Base,
  adresses: string[]
): Promise<Map<string, { rejointLe: Date | null; derniereConnexion: Date | null }>> {
  const parAdresse = new Map<string, { rejointLe: Date | null; derniereConnexion: Date | null }>();
  const cles = [...new Set(adresses.map((a) => a.trim().toLowerCase()))];
  if (cles.length === 0) return parAdresse;

  const [arrivees, connexions] = await Promise.all([
    base
      .select({ email: user.email, le: min(account.createdAt) })
      .from(account)
      .innerJoin(user, sql`${user.id} = ${account.userId}`)
      .where(inArray(sql`lower(${user.email})`, cles))
      .groupBy(user.email),
    base
      .select({ email: user.email, le: max(session.createdAt) })
      .from(session)
      .innerJoin(user, sql`${user.id} = ${session.userId}`)
      .where(inArray(sql`lower(${user.email})`, cles))
      .groupBy(user.email)
  ]);
  for (const a of arrivees) parAdresse.set(a.email.toLowerCase(), { rejointLe: a.le, derniereConnexion: null });
  for (const c of connexions) {
    const k = c.email.toLowerCase();
    parAdresse.set(k, { rejointLe: parAdresse.get(k)?.rejointLe ?? null, derniereConnexion: c.le });
  }
  return parAdresse;
}
