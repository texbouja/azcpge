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
          properties: ['@type', 'id', 'name', 'roles', 'credentials']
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
        roles: compte.roles?.['@type'] === 'Custom' ? Object.keys(compte.roles.roleIds ?? {}) : []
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
