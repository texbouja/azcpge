/**
 * **Le compte d'un élève effacé** (chantier 0.02.10) : son compte Stalwart
 * détruit — sa boîte, ses calendriers, ses fichiers avec lui —, au nom de
 * qui fait le geste, comme l'invitation le crée. Une écriture dans
 * l'annuaire part toujours d'un geste explicite, avec les droits de son
 * auteur (FOUNDATIONS, décision 8).
 */
import { serverStalwartJmap } from '@/lib/stalwart/jmap-server';
import { fetchJmapSession } from '@/lib/stalwart/jmap-api';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';
import { constaterComptes } from '@/lib/sis/annuaire';

export class CompteNonDetruit extends Error {
  constructor(
    message: string,
    readonly type: string
  ) {
    super(message);
  }
}

/** `absent` : aucun compte à cette adresse — l'élève n'avait jamais été invité. */
export async function detruireLeCompte(creds: StalwartCredentials, email: string): Promise<'detruit' | 'absent'> {
  const compte = (await constaterComptes(creds, [email])).get(email.trim().toLowerCase());
  if (!compte) return 'absent';

  const session = await fetchJmapSession(creds.serverUrl, creds.authHeader, { trusted: creds.trusted });
  const accountId = session?.primaryAccounts?.['urn:stalwart:jmap'];
  if (!accountId) throw new CompteNonDetruit('Le document de session ne dit pas le compte courant.', 'session');

  // Un refus de méthode (`forbidden` : le rôle n'a pas `sysAccountDestroy`)
  // lève, au lieu de remplir `notDestroyed` : c'est un refus de l'annuaire,
  // pas une base injoignable.
  const reponses = await serverStalwartJmap(creds, [['x:Account/set', { accountId, destroy: [compte.id] }, 'd']]).catch(
    (error: unknown) => {
      throw new CompteNonDetruit(error instanceof Error ? error.message : 'L’annuaire n’a pas détruit le compte.', 'methode');
    }
  );
  const ecrit = reponses.find((r) => r[0] === 'x:Account/set')?.[1] as
    | { destroyed?: string[]; notDestroyed?: Record<string, { type?: string; description?: string }> }
    | undefined;
  const refus = ecrit?.notDestroyed?.[compte.id];
  if (refus || !ecrit?.destroyed?.includes(compte.id)) {
    throw new CompteNonDetruit(refus?.description ?? 'L’annuaire n’a pas détruit le compte.', refus?.type ?? 'refus');
  }
  return 'detruit';
}
