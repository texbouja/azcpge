/**
 * **Lire l'audimat** (chantier 0.80, lot 4) — l'API d'Umami, sur le réseau
 * interne, par la clé du socle (`AUDIMAT_CLE`). Une clé n'administre rien :
 * Umami la refuse sur les comptes, les mots de passe et les clés.
 */
import type { LigneUmami } from '@/lib/audimat/ecrans';

export class AudimatIndisponible extends Error {}

export interface Fenetre {
  /** Instants, en millisecondes : Umami ne connaît pas l'heure murale. */
  debut: number;
  fin: number;
  fuseau: string;
  /** `re.…` sur le chemin, et la liste des personnes retenues. */
  chemin?: string;
  personnes?: string[];
}

async function lire<T>(route: string, f: Fenetre, extra: Record<string, string> = {}): Promise<T> {
  const url = process.env.AUDIMAT_URL;
  const site = process.env.AUDIMAT_SITE;
  const cle = process.env.AUDIMAT_CLE;
  if (!url || !site || !cle) throw new AudimatIndisponible('audimat non configuré');
  const p = new URLSearchParams({ startAt: String(f.debut), endAt: String(f.fin), timezone: f.fuseau, ...extra });
  if (f.chemin) p.set('path', f.chemin);
  if (f.personnes) p.set('distinctId', `eq.${f.personnes.join(',')}`);
  const r = await fetch(`${url}/api/websites/${site}${route}?${p}`, {
    headers: { authorization: `Bearer ${cle}` },
    signal: AbortSignal.timeout(10000),
    cache: 'no-store',
  }).catch((e: unknown) => {
    throw new AudimatIndisponible(e instanceof Error ? e.message : 'injoignable');
  });
  if (!r.ok) throw new AudimatIndisponible(`${route} : ${r.status}`);
  return (await r.json()) as T;
}

export interface Totaux {
  pageviews: number;
  visitors: number;
  visits: number;
  bounces: number;
  totaltime: number;
  comparison: Omit<Totaux, 'comparison'>;
}

export const totaux = (f: Fenetre) => lire<Totaux>('/stats', f, { compare: 'prev' });

/** Les tranches : étiquetées en heure murale du fuseau demandé, suivie d'un `Z` qui ne veut rien dire. */
export const serie = (f: Fenetre, unite: 'hour' | 'day') =>
  lire<{ pageviews: Array<{ x: string; y: number }>; sessions: Array<{ x: string; y: number }> }>('/pageviews', f, { unit: unite });

export const parPage = (f: Fenetre) => lire<LigneUmami[]>('/metrics/expanded', f, { type: 'path', limit: '2000' });

export const parPersonne = (f: Fenetre) => lire<LigneUmami[]>('/metrics/expanded', f, { type: 'distinctId', limit: '5000' });

/** Les requêtes des pages vues : celles qui portent `depuis=avis` comptent les arrivées par un avis (0.04.8). */
export const parRequete = (f: Fenetre) => lire<Array<{ x: string; y: number }>>('/metrics', f, { type: 'query' });
export const parAppareil = (f: Fenetre) => lire<Array<{ x: string; y: number }>>('/metrics', f, { type: 'device' });
