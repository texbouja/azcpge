import { jetonAuNomDe } from '@/lib/identite/jeton';
import { identiteDuSocle, stalwartInterne } from '@/lib/identite/mode';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';

/**
 * **Les droits du compte des tâches** (`TACHES_COMPTE`, sisadmin@), pour
 * lire et écrire le compte `lms` au nom de tous : le Mur montre à chacun la
 * même chose, sans partage par groupe (0.61, 0.66). Un jeton court, gardé
 * jusqu'à cinq minutes de sa fin. Nul hors de l'identité du socle.
 */
const MARGE_DU_JETON = 5 * 60_000;
const jetons = new Map<string, { creds: StalwartCredentials; jusqua: number }>();

export async function droitsDesTaches(sujet: string): Promise<StalwartCredentials | null> {
  const compte = process.env.TACHES_COMPTE?.trim();
  if (!identiteDuSocle() || !compte) return null;
  const garde = jetons.get(sujet);
  if (garde && garde.jusqua > Date.now()) return garde.creds;
  const { jeton } = await jetonAuNomDe(compte, sujet);
  const creds = { serverUrl: stalwartInterne(), authHeader: `Bearer ${jeton}`, username: compte, hasSessionCookie: false, slot: 0, trusted: true };
  jetons.set(sujet, { creds, jusqua: Date.now() + 15 * 60_000 - MARGE_DU_JETON });
  return creds;
}

/** Après un refus, le jeton se redemande : il a pu être révoqué avant sa fin. */
export function oublierLesDroits(sujet: string): void {
  jetons.delete(sujet);
}
