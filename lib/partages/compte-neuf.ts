import { and, eq, inArray } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type * as schema from '@/db/schema';
import { lmsGroupesVus } from '@/db/schema';
import { serverStalwartJmap } from '@/lib/stalwart/jmap-server';
import { fetchJmapSession } from '@/lib/stalwart/jmap-api';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';

type Base = PostgresJsDatabase<typeof schema>;
const X = ['urn:ietf:params:jmap:core', 'urn:stalwart:jmap'];

/**
 * **Faire voir un compte aux membres d'un groupe** (0.42, lot 10.2 ; Sadik,
 * 8 nov.) — Stalwart v0.16.24 ne fait entrer un compte qui partage à un
 * groupe dans la session des membres qu'au changement de leur appartenance
 * (mesures du lot 7). Au premier partage d'un compte vers un groupe, le
 * socle retire puis remet l'appartenance de chaque membre ; le couple se
 * retient, et ne se refait plus.
 *
 * `creds` : la main du socle dans Stalwart (le compte des tâches). Rend les
 * groupes faits.
 */
export async function faireVoirAuxGroupes(base: Base, creds: StalwartCredentials, compte: string, groupes: string[]): Promise<string[]> {
  const voulus = [...new Set(groupes)].filter((g) => g !== compte);
  if (!voulus.length) return [];
  const deja = await base
    .select({ groupe: lmsGroupesVus.groupe })
    .from(lmsGroupesVus)
    .where(and(eq(lmsGroupesVus.compte, compte), inArray(lmsGroupesVus.groupe, voulus)));
  const neufs = voulus.filter((g) => !deja.some((d) => d.groupe === g));
  if (!neufs.length) return [];

  const session = await fetchJmapSession(creds.serverUrl, creds.authHeader, { trusted: creds.trusted });
  const accountId = session?.primaryAccounts?.['urn:stalwart:jmap'];
  if (!accountId) throw new Error('La session ne dit pas le compte d’administration.');
  const [, [, lus]] = (await serverStalwartJmap(
    creds,
    [
      ['x:Account/query', { accountId }, 'q'],
      ['x:Account/get', { accountId, '#ids': { resultOf: 'q', name: 'x:Account/query', path: '/ids' }, properties: ['@type', 'memberGroupIds'] }, 'g']
    ],
    X
  )) as unknown as Array<[string, { list?: Array<{ id: string; '@type'?: string; memberGroupIds?: Record<string, boolean> }> }, string]>;
  const comptes = lus?.list ?? [];

  const faits: string[] = [];
  for (const groupe of neufs) {
    const membres = membresDe(comptes, groupe);
    // Retirée, puis remise : deux requêtes, pour que Stalwart voie deux changements.
    if (membres.length) {
      await ecrire(creds, accountId, Object.fromEntries(membres.map((m) => [m.id, { memberGroupIds: sans(m.memberGroupIds, groupe) }])));
      await ecrire(creds, accountId, Object.fromEntries(membres.map((m) => [m.id, { memberGroupIds: { ...m.memberGroupIds } }])));
    }
    await base.insert(lmsGroupesVus).values({ compte, groupe }).onConflictDoNothing();
    faits.push(groupe);
  }
  return faits;
}

/** Les comptes membres d'un groupe. Pur. */
export function membresDe<C extends { id: string; memberGroupIds?: Record<string, boolean> }>(comptes: C[], groupe: string): Array<C & { memberGroupIds: Record<string, boolean> }> {
  return comptes.filter((c) => c.memberGroupIds?.[groupe]).map((c) => ({ ...c, memberGroupIds: { ...(c.memberGroupIds ?? {}) } }));
}

/** L'appartenance sans ce groupe. Pur. */
export function sans(appartenances: Record<string, boolean>, groupe: string): Record<string, boolean> {
  return Object.fromEntries(Object.entries(appartenances).filter(([g]) => g !== groupe));
}

async function ecrire(creds: StalwartCredentials, accountId: string, update: Record<string, unknown>): Promise<void> {
  const [[, r]] = (await serverStalwartJmap(creds, [['x:Account/set', { accountId, update }, 's']], X)) as unknown as Array<[string, { notUpdated?: Record<string, { description?: string }> }, string]>;
  const refus = Object.values(r?.notUpdated ?? {})[0];
  if (refus) throw new Error(refus.description ?? 'Stalwart a refusé l’appartenance.');
}
