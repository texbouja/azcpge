import { serverStalwartJmap } from '@/lib/stalwart/jmap-server';
import { fetchJmapSession } from '@/lib/stalwart/jmap-api';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';
import {
  comparer,
  type CorpsEvenement,
  type EvenementEnLigne,
  type SeanceAPousser
} from '@/lib/sis/calendrier';
import { baseSis } from '@/db/client';
import { lesNaturesDuTemps } from '@/lib/sis/natures-en-base';

/**
 * **La poussée du temps vers le calendrier de la classe.**
 *
 * Comme la poussée dans l'annuaire, et pour la même raison : **avec les
 * credentials de qui agit**. Aucun compte de service, aucun minuteur — le
 * calendrier sait qui l'a écrit, et un rôle qu'on retire retire le pouvoir
 * avec lui. C'est la décision 8 de FOUNDATIONS, prise au mot.
 *
 * **Le calendrier visé est celui du groupe de la classe** — `mpsi1@mpstar.ma`
 * — parce que ses élèves y sont déjà. Rien n'est écrit dans le calendrier
 * personnel de qui que ce soit : ce serait deux cents copies d'un même
 * emploi du temps, qui vieilliraient chacune de son côté.
 *
 * **Le droit de le faire et le moyen de l'atteindre sont deux choses.** Le
 * rôle `staff` porte depuis toujours tous les droits JMAP du calendrier —
 * créer, modifier, détruire un événement. Mais dans Stalwart un droit
 * s'exerce **à l'intérieur d'un compte qu'on atteint**, et un compte ne
 * s'atteint que par appartenance ou par partage. Le calendrier de chaque
 * classe est donc partagé avec les responsables du temps
 * (`scripts/partager-les-calendriers.mjs`) ; sans ce partage, la poussée se
 * refuse en le disant, plutôt que de ressembler à une panne.
 */

const CAPACITES_CALENDRIER = ['urn:ietf:params:jmap:core', 'urn:ietf:params:jmap:calendars'];

/** Le plafond du serveur : `maxObjectsInGet` et `maxObjectsInSet` valent 500. */
const PAR_PAQUET = 400;

export class CalendrierRefuse extends Error {
  constructor(
    message: string,
    readonly code: string
  ) {
    super(message);
    this.name = 'CalendrierRefuse';
  }
}

export interface ResultatPoussee {
  /** L'adresse du calendrier écrit, pour que l'écran puisse la nommer. */
  groupe: string;
  posees: number;
  corrigees: number;
  retirees: number;
  /** Ce qui était déjà juste — le chiffre qui dit qu'on n'a pas fait de bruit. */
  inchangees: number;
}

function resultat<T>(reponses: Array<[string, unknown, string]>, methode: string): T | undefined {
  return reponses.find((r) => r[0] === methode)?.[1] as T | undefined;
}

function paquets<T>(liste: T[]): T[][] {
  const tas: T[][] = [];
  for (let i = 0; i < liste.length; i += PAR_PAQUET) tas.push(liste.slice(i, i + PAR_PAQUET));
  return tas;
}

/**
 * Le compte du groupe, par sa partie locale. La recherche passe par la
 * capacité de gestion, que le rôle `staff` porte (`accountsGet`,
 * `accountsQuery`) — c'est le même chemin que la poussée dans l'annuaire.
 */
async function compteDuGroupe(creds: StalwartCredentials, locale: string): Promise<string> {
  const session = await fetchJmapSession(creds.serverUrl, creds.authHeader, { trusted: creds.trusted });
  const gestion = session?.primaryAccounts?.['urn:stalwart:jmap'];

  if (!gestion) throw new CalendrierRefuse('Le document de session ne dit pas le compte courant.', 'session');

  const etat = await serverStalwartJmap(creds, [
    ['x:Account/query', { accountId: gestion }, 'q'],
    [
      'x:Account/get',
      {
        accountId: gestion,
        '#ids': { resultOf: 'q', name: 'x:Account/query', path: '/ids' },
        properties: ['@type', 'name']
      },
      'g'
    ]
  ]);

  const comptes =
    resultat<{ list?: Array<{ id: string; '@type'?: string; name?: string }> }>(etat, 'x:Account/get')?.list ?? [];

  const groupe = comptes.find((c) => c['@type'] === 'Group' && c.name?.trim().toLowerCase() === locale);

  if (!groupe) {
    throw new CalendrierRefuse(`Aucun groupe « ${locale} » dans l'annuaire.`, 'groupe_absent');
  }

  return groupe.id;
}

/** Le calendrier du groupe où l'on peut écrire, et le dire quand il n'y en a pas. */
async function calendrierDuGroupe(creds: StalwartCredentials, compte: string): Promise<string> {
  let reponses: Array<[string, unknown, string]>;

  try {
    reponses = await serverStalwartJmap(
      creds,
      [['Calendar/get', { accountId: compte, ids: null, properties: ['id', 'name', 'myRights'] }, 'c']],
      CAPACITES_CALENDRIER
    );
  } catch {
    // « You do not have access to account … » : le partage n'a pas été posé.
    // Le dire, et dire quoi faire — un refus muet ressemble à une panne.
    throw new CalendrierRefuse(
      'Le calendrier de cette classe ne vous est pas partagé.',
      'calendrier_non_partage'
    );
  }

  const liste =
    resultat<{ list?: Array<{ id: string; myRights?: { mayWriteAll?: boolean } }> }>(reponses, 'Calendar/get')?.list ??
    [];

  const ouvert = liste.find((c) => c.myRights?.mayWriteAll);

  if (!ouvert) {
    throw new CalendrierRefuse(
      'Le calendrier de cette classe est visible mais fermé à l’écriture.',
      'calendrier_en_lecture'
    );
  }

  return ouvert.id;
}

/** Tout ce que le calendrier porte entre deux dates, page après page. */
async function evenementsEnLigne(
  creds: StalwartCredentials,
  compte: string,
  du: string,
  au: string,
  /** Un calendrier seul : un compte qui en porte des dizaines ne se relit pas en entier (0.03.8). */
  seulement?: string
): Promise<EvenementEnLigne[]> {
  const ids: string[] = [];

  for (let position = 0; ; position += PAR_PAQUET) {
    const reponses = await serverStalwartJmap(
      creds,
      [
        [
          'CalendarEvent/query',
          {
            accountId: compte,
            // Les bornes de la requête sont des instants, ce que le filtre
            // exige ; elles servent à borner une fenêtre, pas à dater une
            // séance. Ce qui en sort reste murale.
            filter: { after: `${du}T00:00:00Z`, before: `${au}T23:59:59Z`, ...(seulement ? { inCalendar: seulement } : {}) },
            limit: PAR_PAQUET,
            position
          },
          'q'
        ]
      ],
      CAPACITES_CALENDRIER
    );

    const page = resultat<{ ids?: string[] }>(reponses, 'CalendarEvent/query')?.ids ?? [];
    ids.push(...page);

    if (page.length < PAR_PAQUET) break;
  }

  const evenements: EvenementEnLigne[] = [];

  for (const tas of paquets(ids)) {
    const reponses = await serverStalwartJmap(
      creds,
      [
        [
          'CalendarEvent/get',
          {
            accountId: compte,
            ids: tas,
            properties: ['id', 'uid', 'title', 'start', 'duration', 'locations', 'description', 'calendarIds']
          },
          'g'
        ]
      ],
      CAPACITES_CALENDRIER
    );

    const list =
      resultat<{ list?: Array<EvenementEnLigne & { calendarIds?: Record<string, boolean> }> }>(
        reponses,
        'CalendarEvent/get'
      )?.list ?? [];

    evenements.push(...list);
  }

  return evenements;
}

export interface CiblePoussee {
  /** La partie locale du groupe de la classe — `mpsi1`, `mps`. */
  groupe: string;
  seances: SeanceAPousser[];
  /** La fenêtre synchronisée : l'année scolaire de la classe. */
  du: string;
  au: string;
}

/**
 * Pousse l'emploi du temps d'une classe dans le calendrier de son groupe.
 *
 * L'opération est **rejouable** : chaque séance porte un identifiant stable
 * (`azcpge-seance-<id>`), une seconde poussée corrige au lieu de doubler, et
 * ce qui n'a pas bougé n'est pas réécrit.
 */
export async function pousserLeCalendrier(
  creds: StalwartCredentials,
  cible: CiblePoussee
): Promise<ResultatPoussee> {
  const compte = await compteDuGroupe(creds, cible.groupe);
  const calendrier = await calendrierDuGroupe(creds, compte);
  return { groupe: cible.groupe, ...(await synchroniser(creds, compte, calendrier, cible.seances, cible.du, cible.au)) };
}

/**
 * **Un calendrier rendu conforme à ses séances**, dans un compte donné —
 * celui d'un groupe de classe, ou celui de `diffuseur@` (0.03.8).
 *
 * Rejouable : chaque séance porte un identifiant stable (`azcpge-seance-<id>`),
 * une seconde poussée corrige au lieu de doubler, et ce qui n'a pas bougé
 * n'est pas réécrit. `seulement` restreint la lecture au calendrier visé.
 */
export async function synchroniser(
  creds: StalwartCredentials,
  compte: string,
  calendrier: string,
  seances: SeanceAPousser[],
  du: string,
  au: string,
  seulement = false
): Promise<Omit<ResultatPoussee, 'groupe'>> {
  const enLigne = (await evenementsEnLigne(creds, compte, du, au, seulement ? calendrier : undefined)).filter(
    (e) => !('calendarIds' in e) || (e as { calendarIds?: Record<string, boolean> }).calendarIds?.[calendrier]
  );

  // Les libellés des natures (0.03.10), que les titres disent.
  await lesNaturesDuTemps(baseSis()).catch(() => null);
  const ecart = comparer(enLigne, seances);

  const avecCalendrier = (corps: CorpsEvenement) => ({ ...corps, calendarIds: { [calendrier]: true } });

  for (const tas of paquets(ecart.aCreer)) {
    const create: Record<string, unknown> = {};
    for (const corps of tas) create[corps.uid] = avecCalendrier(corps);
    await ecrire(creds, compte, { create });
  }

  for (const tas of paquets(ecart.aCorriger)) {
    const update: Record<string, unknown> = {};
    // L'`uid` ne se repousse pas : il identifie, il ne se corrige pas.
    for (const { id, corps } of tas) {
      const { uid: _uid, ...champs } = corps;
      void _uid;
      update[id] = champs;
    }
    await ecrire(creds, compte, { update });
  }

  for (const tas of paquets(ecart.aRetirer)) {
    await ecrire(creds, compte, { destroy: tas });
  }

  return {
    posees: ecart.aCreer.length,
    corrigees: ecart.aCorriger.length,
    retirees: ecart.aRetirer.length,
    inchangees: seances.length - ecart.aCreer.length - ecart.aCorriger.length
  };
}

/**
 * Une écriture, et son refus lu.
 *
 * **Un refus partiel ne s'écrit jamais « succès ».** `CalendarEvent/set` rend
 * ce qu'il n'a pas fait dans `notCreated`/`notUpdated`/`notDestroyed` sans que
 * l'appel échoue : ne pas les lire, c'est annoncer une synchronisation qui
 * n'a pas eu lieu.
 */
async function ecrire(
  creds: StalwartCredentials,
  compte: string,
  geste: { create?: Record<string, unknown>; update?: Record<string, unknown>; destroy?: string[] }
): Promise<void> {
  const reponses = await serverStalwartJmap(
    creds,
    [['CalendarEvent/set', { accountId: compte, ...geste }, 's']],
    CAPACITES_CALENDRIER
  );

  interface Ecriture {
    notCreated?: Record<string, { type?: string; description?: string }>;
    notUpdated?: Record<string, { type?: string; description?: string }>;
    notDestroyed?: Record<string, { type?: string; description?: string }>;
  }

  const ecrit = resultat<Ecriture>(reponses, 'CalendarEvent/set');
  const refus =
    Object.values(ecrit?.notCreated ?? {})[0] ??
    Object.values(ecrit?.notUpdated ?? {})[0] ??
    Object.values(ecrit?.notDestroyed ?? {})[0];

  if (refus) {
    throw new CalendrierRefuse(refus.description ?? 'Le calendrier a refusé l’écriture.', refus.type ?? 'refus');
  }
}
