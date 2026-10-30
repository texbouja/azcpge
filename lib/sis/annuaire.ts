import { serverStalwartJmap } from '@/lib/stalwart/jmap-server';
import { fetchJmapSession } from '@/lib/stalwart/jmap-api';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';
import type { JmapMethodResponse } from '@/lib/stalwart/jmap-passthrough';
import { logger } from '@/lib/logger';

/**
 * **L'état d'un compte dans l'annuaire, constaté — jamais recopié.**
 *
 * La base SIS porte l'*intention* : qui le centre veut voir inscrit. L'annuaire
 * porte le *fait* : qui existe et peut entrer. Recopier le second dans la
 * première créerait un duplicata que le § 3 du plan interdit, et qui vieillirait
 * en silence — un compte créé à la main sur `mail.mpstar.ma` n'aurait jamais
 * existé pour nous.
 *
 * On constate donc à chaque rendu, par l'adresse, qui est la clé de liaison.
 */
export type EtatCompte =
  /** Le compte existe et porte une credential : la personne peut entrer. */
  | 'lie'
  /** Le compte existe, sans credential : inscrit mais pas encore invité. */
  | 'muet'
  /** Aucun compte à cette adresse. */
  | 'absent';

export interface CompteConstate {
  /** L'identifiant du compte dans l'annuaire — ce qu'une écriture vise. */
  id: string;
  etat: EtatCompte;
  /** Les rôles maison portés, par leur nom de convention. */
  roles: string[];
  /**
   * Les identifiants des groupes dont le compte est membre — les classes.
   *
   * C'est ce qui permet au bouton *Synchroniser* de dire vrai : sans cette
   * appartenance, on ne saurait pas qu'une fiche a changé de classe sans que
   * l'annuaire l'ait suivie, et le témoin de divergence mentirait.
   */
  groupes: string[];
}

/**
 * Constate les comptes d'une liste d'adresses, **au nom de qui demande**.
 *
 * Les credentials sont celles du compte courant : le SIS ne détient aucun
 * pouvoir propre, il agit toujours pour quelqu'un. Un `staff` qui n'aurait pas
 * `sysAccountQuery` obtiendrait donc une carte vide plutôt qu'une erreur — la
 * liste s'affiche alors sans la colonne « compte », ce qui est préférable à un
 * écran qui refuse de se montrer.
 */
export async function constaterComptes(
  creds: StalwartCredentials,
  adresses: string[]
): Promise<Map<string, CompteConstate>> {
  const carte = new Map<string, CompteConstate>();

  // Une base vide ne dérange pas l'annuaire.
  if (adresses.length === 0) return carte;

  try {
    const session = await fetchJmapSession(creds.serverUrl, creds.authHeader, { trusted: creds.trusted });
    const accountId = session?.primaryAccounts?.['urn:stalwart:jmap'];

    if (!accountId) return carte;

    const reponses = await serverStalwartJmap(creds, [
      ['x:Account/query', { accountId }, 'q'],
      [
        'x:Account/get',
        {
          accountId,
          '#ids': { resultOf: 'q', name: 'x:Account/query', path: '/ids' },
          // `@type` distingue une personne (`User`) d'une classe (`Group`) —
          // il ne revient que si on le demande.
          properties: ['@type', 'id', 'name', 'roles', 'credentials', 'memberGroupIds']
        },
        'g'
      ]
    ]);

    interface ComptesLus {
      list?: Array<{
        '@type'?: string;
        id?: string;
        name?: string;
        roles?: { '@type'?: string; roleIds?: Record<string, boolean> };
        credentials?: Record<string, unknown> | null;
        memberGroupIds?: Record<string, boolean> | null;
      }>;
    }

    const lus = reponses.find((r) => r[0] === 'x:Account/get')?.[1] as ComptesLus | undefined;
    const voulues = new Set(adresses.map((a) => a.trim().toLowerCase()));

    for (const compte of lus?.list ?? []) {
      if (compte['@type'] !== 'User') continue;

      const nom = compte.name?.trim().toLowerCase();
      if (!nom) continue;

      // `name` est la partie locale ; l'adresse complète se reforme avec le
      // domaine du centre. On ne garde que ce qu'on a demandé.
      const adresse = [...voulues].find((a) => a === nom || a.split('@')[0] === nom);
      if (!adresse) continue;

      const credentials = compte.credentials;
      const parle = !!credentials && Object.keys(credentials).length > 0;

      if (!compte.id) continue;

      carte.set(adresse, {
        id: compte.id,
        etat: parle ? 'lie' : 'muet',
        // Les noms de rôles se résolvent à l'écran des rôles, pas ici : cette
        // carte dit l'état du compte, la résolution fine viendrait d'un
        // `Role/get` qu'on ne fait pas pour chaque ligne d'un tableau.
        roles: compte.roles?.['@type'] === 'Custom' ? Object.keys(compte.roles.roleIds ?? {}) : [],
        // Un `Set` sérialisé est une carte dont seules les clés vraies
        // comptent (constat 0.02, T1.2).
        groupes: Object.entries(compte.memberGroupIds ?? {})
          .filter(([, present]) => present)
          .map(([id]) => id)
      });
    }
  } catch (error) {
    // L'annuaire muet n'empêche pas la liste de se montrer : le métier vit en
    // base SIS, l'annuaire n'en est que le reflet.
    logger.warn('SIS : annuaire injoignable, la liste se montre sans l’état des comptes', {
      error: error instanceof Error ? error.message : 'inconnu'
    });
  }

  return carte;
}

export type { JmapMethodResponse };

/**
 * Les groupes de l'annuaire, par identifiant → nom.
 *
 * Une classe est un groupe. Pour dire si une fiche diverge de l'annuaire, il
 * faut traduire l'appartenance constatée (des identifiants) en noms de classes
 * (ce que la base SIS connaît). Neuf groupes, une requête — c'est moins cher
 * que d'interroger l'annuaire ligne par ligne, et c'est la seule traduction
 * dont la grille a besoin.
 */
export async function groupesDuCentre(creds: StalwartCredentials): Promise<Map<string, string>> {
  const carte = new Map<string, string>();
  try {
    for (const c of await comptesDuCentre(creds)) if (c.type === 'Group') carte.set(c.id, c.name);
  } catch (error) {
    // Sans traduction, le témoin de divergence se tait plutôt que de mentir.
    logger.warn('SIS : les groupes de l’annuaire ne se sont pas lus', {
      error: error instanceof Error ? error.message : 'inconnu'
    });
  }
  return carte;
}

/**
 * **Tous les comptes de l'annuaire** — personnes et groupes, par leur nom
 * local. Stalwart 0.16 ne filtre pas sur le genre (`type` refusé) : tous les
 * comptes se lisent. Au-delà de 500 comptes, une seule lecture serait refusée
 * (`maxObjectsInGet`, 0.41, lot 5) : la requête se pagine, la lecture se fait
 * par lots. Lève si l'annuaire est hors de portée.
 */
export async function comptesDuCentre(creds: StalwartCredentials): Promise<Array<{ type: 'User' | 'Group' | string; id: string; name: string }>> {
  const session = await fetchJmapSession(creds.serverUrl, creds.authHeader, { trusted: creds.trusted });
  const accountId = session?.primaryAccounts?.['urn:stalwart:jmap'];
  if (!accountId) throw new Error('annuaire hors de portée');

  const ids: string[] = [];
  for (let position = 0; position < 100_000; ) {
    const [q] = (await serverStalwartJmap(creds, [['x:Account/query', { accountId, position, calculateTotal: true }, 'q']])) as unknown as Array<[string, { ids?: string[]; total?: number }, string]>;
    const page = q?.[1]?.ids ?? [];
    if (!page.length) break;
    ids.push(...page);
    position += page.length;
    if (typeof q[1].total === 'number' && position >= q[1].total) break;
  }

  interface Lus {
    list?: Array<{ '@type'?: string; id?: string; name?: string }>;
  }
  const core = (session?.capabilities?.['urn:ietf:params:jmap:core'] ?? {}) as { maxObjectsInGet?: number; maxCallsInRequest?: number };
  const parLecture = Number(core.maxObjectsInGet) || 500;
  const parRequete = Number(core.maxCallsInRequest) || 16;
  const lots: string[][] = [];
  for (let i = 0; i < ids.length; i += parLecture) lots.push(ids.slice(i, i + parLecture));
  const comptes: Array<{ type: string; id: string; name: string }> = [];
  for (let i = 0; i < lots.length; i += parRequete) {
    const reponses = await serverStalwartJmap(
      creds,
      lots.slice(i, i + parRequete).map((lot, j) => ['x:Account/get', { accountId, ids: lot, properties: ['@type', 'id', 'name'] }, `g${j}`])
    );
    for (const r of reponses) {
      if (r[0] !== 'x:Account/get') continue;
      for (const c of (r[1] as Lus).list ?? []) if (c.id && c.name) comptes.push({ type: c['@type'] ?? '', id: c.id, name: c.name });
    }
  }
  return comptes;
}
