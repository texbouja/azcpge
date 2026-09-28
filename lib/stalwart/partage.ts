import { serverStalwartJmap } from '@/lib/stalwart/jmap-server';
import { fetchJmapSession } from '@/lib/stalwart/jmap-api';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';

/**
 * **Le plafond des destinataires d'un partage** (chantier 0.20.1, lot 4) —
 * `Sharing.maxShares` de Stalwart, par élément partagé : fichier, calendrier,
 * carnet. Il se lit et se pose **au nom de qui agit** ; seul un compte qui
 * porte `sysSharingGet` / `sysSharingUpdate` (le rôle maison `admin`) le
 * peut. Sinon, c'est l'`admin@` natif de Stalwart qui le règle.
 */
export const PLAFOND_MIN = 1;
export const PLAFOND_MAX = 1000;

export class PlafondRefuse extends Error {
  constructor(readonly code: 'sans_droit' | 'refuse') {
    super(code);
    this.name = 'PlafondRefuse';
  }
}

async function compteAdministration(creds: StalwartCredentials): Promise<string> {
  const session = await fetchJmapSession(creds.serverUrl, creds.authHeader, { trusted: creds.trusted });
  const id = session?.primaryAccounts?.['urn:stalwart:jmap'];
  if (!id) throw new PlafondRefuse('sans_droit');
  return id;
}

export async function lirePlafond(creds: StalwartCredentials): Promise<number> {
  const accountId = await compteAdministration(creds);
  const [[nom, r]] = await serverStalwartJmap(creds, [['x:Sharing/get', { accountId, ids: ['singleton'] }, 'g']]);
  const valeur = (r as { list?: Array<{ maxShares?: number }> }).list?.[0]?.maxShares;
  if (nom === 'error' || typeof valeur !== 'number') throw new PlafondRefuse('sans_droit');
  return valeur;
}

export async function poserPlafond(creds: StalwartCredentials, valeur: number): Promise<void> {
  const accountId = await compteAdministration(creds);
  const [[nom, r]] = await serverStalwartJmap(creds, [['x:Sharing/set', { accountId, update: { singleton: { maxShares: valeur } } }, 's']]);
  if (nom === 'error') throw new PlafondRefuse('sans_droit');
  const refus = (r as { notUpdated?: Record<string, { type?: string }> }).notUpdated?.singleton;
  if (refus) throw new PlafondRefuse(refus.type === 'forbidden' ? 'sans_droit' : 'refuse');

  // Posée, la valeur ne vaut qu'après rechargement des réglages (mesuré le
  // 28 sept. : Stalwart refusait encore à 32) — comme `UpdateApps` pour le
  // tableau de bord.
  const [[nomR, rr]] = await serverStalwartJmap(creds, [['x:Action/set', { accountId, create: { r: { '@type': 'ReloadSettings' } } }, 'a']]);
  if (nomR === 'error' || (rr as { notCreated?: Record<string, unknown> }).notCreated?.r) throw new PlafondRefuse('refuse');
}
