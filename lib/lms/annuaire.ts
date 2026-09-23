import { serverStalwartJmap } from '@/lib/stalwart/jmap-server';
import { fetchJmapSession } from '@/lib/stalwart/jmap-api';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';
import { appartenancesVoulues, type GroupesVoulus } from '@/lib/lms/groupes';

/**
 * **Les groupes dans l'annuaire — les trouver, créer ceux du LMS qui
 * manquent, et dire à qui en être.**
 *
 * Tout se fait avec les credentials de qui agit : la scolarité qui pousse un
 * compte ou affecte un professeur (`superStaff` porte `sysAccountCreate` et
 * `sysAccountUpdate`), ou l'exploitation qui pose les groupes de l'année. Aucun
 * compte de service.
 *
 * Un groupe du LMS se crée **sans rôle** (`Custom`, vide) : il ne sert qu'à
 * partager. Il ne reçoit pas de courrier — l'annonce part à chaque élève
 * (plan 0.20, § 3).
 */
export interface CompteAnnuaire {
  id: string;
  '@type'?: string;
  name?: string;
  memberGroupIds?: Record<string, boolean> | null;
}

export interface GroupesResolus {
  /** L'ensemble à écrire, sous la forme que Stalwart accepte (`{id: true}`). */
  memberGroupIds: Record<string, boolean>;
  /** Ce qui n'a pas pu se faire sans que le reste échoue. */
  reserves: string[];
}

type Reponses = Array<[string, unknown, string]>;

function resultat<T>(reponses: Reponses, methode: string, id?: string): T | undefined {
  return reponses.find((r) => r[0] === methode && (id === undefined || r[2] === id))?.[1] as T | undefined;
}

const nomNormal = (nom: string | undefined) => (nom ?? '').trim().toLowerCase();

/**
 * Résout les groupes voulus en identifiants, crée ceux du LMS qui manquent,
 * et rend l'ensemble des appartenances à écrire.
 */
export async function resoudreLesGroupes(
  creds: StalwartCredentials,
  accountId: string,
  domainId: string,
  comptes: CompteAnnuaire[],
  actuelles: string[],
  voulus: GroupesVoulus,
  tenus: Set<string>
): Promise<GroupesResolus> {
  const reserves: string[] = [];
  const groupes = new Map(
    comptes.filter((c) => c['@type'] === 'Group').map((c) => [nomNormal(c.name), c.id])
  );
  const nomDe = new Map(comptes.filter((c) => c['@type'] === 'Group').map((c) => [c.id, nomNormal(c.name)]));

  const ids: string[] = [];

  if (voulus.classe) {
    const id = groupes.get(voulus.classe);
    // Une classe absente de l'annuaire ne fait pas échouer la poussée : la
    // personne existe, son rattachement se corrige. On le dit.
    if (id) ids.push(id);
    else reserves.push('groupe_absent');
  }

  const manquants = voulus.lms.filter((nom) => !groupes.has(nom));
  for (const nom of voulus.lms) {
    const id = groupes.get(nom);
    if (id) ids.push(id);
  }

  if (manquants.length > 0) {
    const reponses = (await serverStalwartJmap(creds, [
      [
        'x:Account/set',
        {
          accountId,
          create: Object.fromEntries(
            manquants.map((nom, i) => [
              `g${i}`,
              { '@type': 'Group', name: nom, domainId, roles: { '@type': 'Custom', roleIds: {} } }
            ])
          )
        },
        'c'
      ]
    ])) as Reponses;

    const ecrit = resultat<{ created?: Record<string, { id: string }>; notCreated?: Record<string, unknown> }>(
      reponses,
      'x:Account/set'
    );

    for (const [cle, cree] of Object.entries(ecrit?.created ?? {})) {
      ids.push(cree.id);
      nomDe.set(cree.id, manquants[Number(cle.slice(1))]);
    }
    if (Object.keys(ecrit?.notCreated ?? {}).length > 0) reserves.push('groupe_lms_absent');
  }

  const voulues = appartenancesVoulues(actuelles, (id) => nomDe.get(id), tenus, ids);

  return { memberGroupIds: Object.fromEntries(voulues.map((id) => [id, true])), reserves };
}

/** L'état de l'annuaire dont la résolution a besoin, en un aller-retour. */
export async function lireLAnnuaire(
  creds: StalwartCredentials,
  domaine: string
): Promise<{ accountId: string; domainId: string | undefined; comptes: CompteAnnuaire[] }> {
  const session = await fetchJmapSession(creds.serverUrl, creds.authHeader, { trusted: creds.trusted });
  const accountId = session?.primaryAccounts?.['urn:stalwart:jmap'];

  if (!accountId) throw new Error('Le document de session ne dit pas le compte courant.');

  const reponses = (await serverStalwartJmap(creds, [
    ['x:Domain/query', {}, 'd'],
    ['x:Domain/get', { '#ids': { resultOf: 'd', name: 'x:Domain/query', path: '/ids' }, properties: ['name'] }, 'dg'],
    ['x:Account/query', { accountId }, 'q'],
    [
      'x:Account/get',
      {
        accountId,
        '#ids': { resultOf: 'q', name: 'x:Account/query', path: '/ids' },
        properties: ['@type', 'name', 'memberGroupIds']
      },
      'g'
    ]
  ])) as Reponses;

  const domaines = resultat<{ list?: Array<{ id: string; name?: string }> }>(reponses, 'x:Domain/get')?.list ?? [];

  return {
    accountId,
    domainId: domaines.find((d) => nomNormal(d.name) === domaine.toLowerCase())?.id,
    comptes: resultat<{ list?: CompteAnnuaire[] }>(reponses, 'x:Account/get')?.list ?? []
  };
}

/**
 * **Aligne les groupes d'un compte existant**, sans rien toucher d'autre — le
 * geste d'affectation s'en sert : il change ce qu'un professeur enseigne, pas
 * son rôle ni son nom. Un compte absent n'est pas créé.
 */
export async function alignerLesGroupes(
  creds: StalwartCredentials,
  adresse: string,
  voulus: GroupesVoulus,
  tenus: Set<string>
): Promise<{ etat: 'aligne' | 'sans_compte'; reserves: string[] }> {
  const [partie, domaine] = adresse.trim().toLowerCase().split('@');
  const annuaire = await lireLAnnuaire(creds, domaine);
  const compte = annuaire.comptes.find((c) => c['@type'] === 'User' && nomNormal(c.name) === partie);

  if (!compte || !annuaire.domainId) return { etat: 'sans_compte', reserves: [] };

  const resolus = await resoudreLesGroupes(
    creds,
    annuaire.accountId,
    annuaire.domainId,
    annuaire.comptes,
    Object.keys(compte.memberGroupIds ?? {}),
    voulus,
    tenus
  );

  const reponses = (await serverStalwartJmap(creds, [
    [
      'x:Account/set',
      { accountId: annuaire.accountId, update: { [compte.id]: { memberGroupIds: resolus.memberGroupIds } } },
      's'
    ]
  ])) as Reponses;

  const refus = Object.values(
    resultat<{ notUpdated?: Record<string, { description?: string }> }>(reponses, 'x:Account/set')?.notUpdated ?? {}
  )[0];
  if (refus) throw new Error(refus.description ?? 'Stalwart a refusé l’écriture.');

  return { etat: 'aligne', reserves: resolus.reserves };
}
