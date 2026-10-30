/**
 * **`diffuseur@`, le porteur des calendriers de chacun** (chantier 0.03.8).
 *
 * Le calendrier de chacun doit être à lui seul, et aucun compte du centre
 * n'atteint les comptes personnels : `diffuseur@` porte ces calendriers et
 * les partage en lecture à qui ils concernent. Le socle y écrit en son nom,
 * par un jeton qu'il se signe (FOUNDATIONS, l'exception de `diffuseur@`).
 *
 * Un calendrier se reconnaît à sa **clé**, rangée dans sa description
 * (`azcpge:groupe:<cohorte>`, `azcpge:cours:<personne>`…) : son nom peut
 * changer, la clé non. Les événements d'une même séance paraissent dans
 * plusieurs calendriers du compte (le groupe, le colleur) : leur
 * identifiant porte donc la marque du calendrier.
 */
import type { StalwartCredentials } from '@/lib/stalwart/credentials';
import { serverStalwartJmap } from '@/lib/stalwart/jmap-server';
import { fetchJmapSession } from '@/lib/stalwart/jmap-api';
import { jetonAuNomDe } from '@/lib/identite/jeton';
import { stalwartInterne } from '@/lib/identite/mode';
import type { SeanceAPousser } from '@/lib/sis/calendrier';
import { synchroniser, type ResultatPoussee } from '@/lib/sis/poussee-calendrier';

export const DIFFUSEUR = 'diffuseur@mpstar.ma';
const CALENDRIERS = ['urn:ietf:params:jmap:core', 'urn:ietf:params:jmap:calendars'] as const;

type Droits = Record<string, boolean>;

/** La lecture seule : voir les événements, rien d'autre. */
export const LECTURE: Droits = {
  mayReadFreeBusy: true,
  mayReadItems: true,
  mayWriteAll: false,
  mayWriteOwn: false,
  mayUpdatePrivate: false,
  mayRSVP: false,
  mayShare: false,
  mayDelete: false
};

const tire = <T>(reponses: Array<[string, unknown, string]>, methode: string) => reponses.find((r) => r[0] === methode)?.[1] as T | undefined;
const attendre = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Stalwart limite le débit (429) : on reprend, à délai croissant, plutôt que d'échouer. */
export async function avecPatience<T>(faire: () => Promise<T>): Promise<T> {
  for (let essai = 0; ; essai++) {
    try {
      return await faire();
    } catch (erreur) {
      if (essai >= 5 || !(erreur instanceof Error && /429/.test(erreur.message))) throw erreur;
      await attendre(2000 * 2 ** essai);
    }
  }
}

export interface Diffuseur {
  creds: StalwartCredentials;
  compte: string;
  /** Les calendriers déjà là, par clé. */
  calendriers: Map<string, { id: string; name: string; shareWith: Record<string, Droits> }>;
}

/** Le compte de `diffuseur@`, au nom duquel le socle écrit, et ses calendriers. */
export async function leDiffuseur(): Promise<Diffuseur> {
  const { jeton } = await jetonAuNomDe(DIFFUSEUR, 'diffuseur');
  const creds: StalwartCredentials = { serverUrl: stalwartInterne(), authHeader: `Bearer ${jeton}`, username: DIFFUSEUR, hasSessionCookie: false, slot: 0, trusted: true };
  const session = await fetchJmapSession(creds.serverUrl, creds.authHeader, { trusted: true });
  const compte = session?.primaryAccounts?.['urn:ietf:params:jmap:calendars'];
  if (!compte) throw new Error('diffuseur@ : pas de compte de calendrier');
  const lu = await avecPatience(() => serverStalwartJmap(creds, [['Calendar/get', { accountId: compte, ids: null, properties: ['id', 'name', 'description', 'shareWith'] }, 'c']], CALENDRIERS));
  const liste = tire<{ list?: Array<{ id: string; name: string; description?: string | null; shareWith?: Record<string, Droits> | null }> }>(lu, 'Calendar/get')?.list ?? [];
  const calendriers = new Map(liste.filter((c) => c.description?.startsWith('azcpge:')).map((c) => [c.description as string, { id: c.id, name: c.name, shareWith: c.shareWith ?? {} }]));
  return { creds, compte, calendriers };
}

const memesPartages = (a: Record<string, Droits>, b: Record<string, Droits>) =>
  Object.keys(a).length === Object.keys(b).length && Object.keys(a).every((k) => !!b[k] && Object.keys(LECTURE).every((d) => !!a[k][d] === !!b[k][d]));

export interface CalendrierVoulu {
  /** `azcpge:groupe:<cohorte>` — ce qui le reconnaît, quoi que devienne son nom. */
  cle: string;
  nom: string;
  /** Les comptes de Stalwart qui le lisent. */
  lecteurs: string[];
  seances: SeanceAPousser[];
  du: string;
  au: string;
}

/**
 * Le calendrier voulu, créé s'il manque, nommé et partagé comme il doit
 * l'être, puis rendu conforme à ses séances.
 */
export async function publier(d: Diffuseur, voulu: CalendrierVoulu): Promise<Omit<ResultatPoussee, 'groupe'> & { cree: boolean }> {
  const partage = Object.fromEntries(voulu.lecteurs.map((id) => [id, LECTURE]));
  let la = d.calendriers.get(voulu.cle);
  let cree = false;
  if (!la) {
    const r = await avecPatience(() =>
      serverStalwartJmap(d.creds, [['Calendar/set', { accountId: d.compte, create: { n: { name: voulu.nom, description: voulu.cle, shareWith: partage } } }, 's']], CALENDRIERS)
    );
    const id = tire<{ created?: Record<string, { id: string }>; notCreated?: Record<string, unknown> }>(r, 'Calendar/set')?.created?.n?.id;
    if (!id) throw new Error(`diffuseur@ : « ${voulu.nom} » non créé — ${JSON.stringify(tire(r, 'Calendar/set')).slice(0, 160)}`);
    la = { id, name: voulu.nom, shareWith: partage };
    d.calendriers.set(voulu.cle, la);
    cree = true;
  } else if (la.name !== voulu.nom || !memesPartages(la.shareWith, partage)) {
    const id = la.id;
    await avecPatience(() => serverStalwartJmap(d.creds, [['Calendar/set', { accountId: d.compte, update: { [id]: { name: voulu.nom, shareWith: partage } } }, 's']], CALENDRIERS));
    la.name = voulu.nom;
    la.shareWith = partage;
  }
  // L'identifiant de l'événement porte la marque du calendrier : une colle est aussi chez son colleur.
  const marque = voulu.cle.replace(/[^a-z0-9]/gi, '').slice(-24);
  const seances = voulu.seances.map((s) => ({ ...s, id: `${s.id}.${marque}` }));
  const calendrier = la.id;
  return { cree, ...(await avecPatience(() => synchroniser(d.creds, d.compte, calendrier, seances, voulu.du, voulu.au, true))) };
}
