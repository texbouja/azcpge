/**
 * **La copie des rôles dans Stalwart** (chantier 0.15, lot 10 ; plan § 6).
 *
 * Le socle est l'autorité des rôles ; Stalwart en garde une copie, parce que
 * les appels d'administration du socle (comptes, domaines, partages) gardent
 * les permissions de qui agit. La copie va **à sens unique**, par le JMAP
 * d'administration, sous `TACHES_COMPTE` (`sisadmin@`) — aucun script chez
 * Stalwart :
 *
 * - à chaque jeton signé, si les rôles ont changé depuis la dernière copie
 *   (`roles_copies`) ;
 * - aussitôt qu'un rôle change dans le socle ;
 * - chaque nuit, pour tous (`reconcilier`) — elle rattrape une écriture
 *   manquée, ou une retouche faite à la main dans Stalwart.
 */
import { eq, isNotNull, or } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { user } from '@/db/schema/identite';
import { jetonAuNomDe } from '@/lib/identite/jeton';
import { stalwartInterne } from '@/lib/identite/mode';
import { lireLeChampRole } from '@/lib/identite/roles';
import { estUnCompteDeFonction, estUnRoleDeFonction } from '@/lib/identite/fonctions';

/** Ce qui se recopie : les rôles de fonction (0.15.8) n'ont pas de boîte où vivre. */
const copiables = (champ: string | null | undefined) => lireLeChampRole(champ).filter((r) => !estUnRoleDeFonction(r));
import { logger } from '@/lib/logger';

const X = ['urn:ietf:params:jmap:core', 'urn:stalwart:jmap'];
type Reponse = Array<[string, Record<string, unknown>, string]>;

interface Main {
  appeler: (calls: unknown[]) => Promise<Reponse>;
  compte: string;
  idsDesRoles: Map<string, string>;
  nomsDesRoles: Map<string, string>;
}

/** La main du socle dans Stalwart : `TACHES_COMPTE`, par un jeton qu'il se signe. */
async function laMain(): Promise<Main> {
  const machine = process.env.TACHES_COMPTE?.trim();
  if (!machine) throw new Error('TACHES_COMPTE manque : personne pour écrire la copie des rôles.');
  const { jeton } = await jetonAuNomDe(machine, 'copie-des-roles');
  const entetes = { authorization: `Bearer ${jeton}`, 'content-type': 'application/json' };
  const session = await (await fetch(`${stalwartInterne()}/jmap/session`, { headers: entetes })).json();
  const compte = session.primaryAccounts?.['urn:stalwart:jmap'] as string;
  const appeler = async (calls: unknown[]): Promise<Reponse> => {
    const r = await fetch(`${stalwartInterne()}/jmap/`, { method: 'POST', headers: entetes, body: JSON.stringify({ using: X, methodCalls: calls }) });
    if (!r.ok) throw new Error(`Stalwart a répondu ${r.status}.`);
    return (await r.json()).methodResponses;
  };
  const [[, roles]] = await appeler([['x:Role/get', { accountId: compte, ids: null, properties: ['description'] }, 'r']]);
  const liste = (roles.list ?? []) as Array<{ id: string; description?: string }>;
  return {
    appeler,
    compte,
    idsDesRoles: new Map(liste.map((r) => [(r.description ?? '').trim(), r.id])),
    nomsDesRoles: new Map(liste.map((r) => [r.id, (r.description ?? '').trim()])),
  };
}

/** Les rôles du socle, en valeur du champ `roles` d'un compte Stalwart. */
function champStalwart(main: Main, roles: readonly string[]): Record<string, unknown> {
  const ids = roles.map((r) => main.idsDesRoles.get(r)).filter((id): id is string => !!id);
  return ids.length ? { '@type': 'Custom', roleIds: Object.fromEntries(ids.map((id) => [id, true])) } : { '@type': 'User' };
}

/** Les rôles du centre que porte un compte Stalwart, par leur nom. */
function rolesPortes(main: Main, roles: { '@type'?: string; roleIds?: Record<string, boolean> } | undefined): string[] {
  if (roles?.['@type'] !== 'Custom') return [];
  return lireLeChampRole(Object.keys(roles.roleIds ?? {}).map((id) => main.nomsDesRoles.get(id) ?? '').join(','));
}

async function ecrire(main: Main, idStalwart: string, roles: readonly string[]): Promise<void> {
  const [[, r]] = await main.appeler([['x:Account/set', { accountId: main.compte, update: { [idStalwart]: { roles: champStalwart(main, roles) } } }, 's']]);
  const refus = Object.values((r.notUpdated ?? {}) as Record<string, { description?: string }>)[0];
  if (refus) throw new Error(refus.description ?? 'Stalwart a refusé la copie des rôles.');
}

async function noterLaCopie(adresse: string, champ: string): Promise<void> {
  await baseSis().update(user).set({ rolesCopies: champ }).where(eq(user.email, adresse));
}

/**
 * Copie les rôles d'une adresse dans Stalwart, s'ils ont changé depuis la
 * dernière copie (ou toujours, avec `forcer`). Rend vrai si elle a écrit.
 */
export async function copierLesRoles(adresse: string, { forcer = false } = {}): Promise<boolean> {
  const courriel = adresse.trim().toLowerCase();
  const [ligne] = await baseSis().select({ role: user.role, copie: user.rolesCopies }).from(user).where(eq(user.email, courriel)).limit(1);
  // Un compte de fonction n'a pas de boîte : rien à chercher dans Stalwart.
  if (!ligne || estUnCompteDeFonction(lireLeChampRole(ligne.role))) return false;
  const voulus = copiables(ligne.role);
  const champ = voulus.join(',');
  if (!forcer && ligne.copie === champ) return false;

  const main = await laMain();
  const [[, q], [, g]] = await main.appeler([
    // Le filtre ne connaît que la partie locale ; l'adresse entière se vérifie ensuite.
    ['x:Account/query', { accountId: main.compte, filter: { name: courriel.split('@')[0] } }, 'q'],
    ['x:Account/get', { accountId: main.compte, '#ids': { resultOf: 'q', name: 'x:Account/query', path: '/ids' }, properties: ['emailAddress'] }, 'g'],
  ]);
  void q;
  const compte = ((g.list ?? []) as Array<{ id: string; emailAddress?: string }>).find((c) => c.emailAddress?.toLowerCase() === courriel);
  if (!compte) return false; // pas encore de boîte : la nuit la rattrapera
  await ecrire(main, compte.id, voulus);
  await noterLaCopie(courriel, champ);
  return true;
}

/** La copie, sans jamais faire échouer ce qui la déclenche (une connexion, un jeton). */
export async function copierLesRolesSansBloquer(adresse: string): Promise<void> {
  try {
    await copierLesRoles(adresse);
  } catch (erreur) {
    logger.warn('identité : la copie des rôles dans Stalwart a échoué', { adresse, error: erreur instanceof Error ? erreur.message : String(erreur) });
  }
}

/**
 * **La réconciliation** : tous les comptes de Stalwart que le socle connaît
 * reçoivent les rôles du socle, quoi qu'ils portent. Un compte que le socle ne
 * connaît pas (l'admin de Stalwart, un compte de recette) est laissé tel quel.
 */
export async function reconcilier(journal: (ligne: string) => void, appliquer: boolean): Promise<number> {
  const main = await laMain();
  const [, [, g]] = await main.appeler([
    ['x:Account/query', { accountId: main.compte, limit: 5000 }, 'q'],
    ['x:Account/get', { accountId: main.compte, '#ids': { resultOf: 'q', name: 'x:Account/query', path: '/ids' }, properties: ['emailAddress', 'roles'] }, 'g'],
  ]);
  const comptes = (g.list ?? []) as Array<{ id: string; '@type'?: string; emailAddress?: string; roles?: { '@type'?: string; roleIds?: Record<string, boolean> } }>;
  const socle = await baseSis().select({ email: user.email, role: user.role }).from(user).where(or(isNotNull(user.role), isNotNull(user.rolesCopies)));
  const voulus = new Map(socle.map((u) => [u.email.toLowerCase(), copiables(u.role)]));

  let corriges = 0;
  for (const c of comptes) {
    const adresse = c.emailAddress?.toLowerCase();
    if (c['@type'] === 'Group' || !adresse || !voulus.has(adresse)) continue;
    const attendu = voulus.get(adresse) ?? [];
    const porte = rolesPortes(main, c.roles);
    if ([...porte].sort().join(',') === [...attendu].sort().join(',')) continue;
    corriges += 1;
    journal(`  ${adresse} : ${porte.join(',') || '—'} → ${attendu.join(',') || '—'}`);
    if (appliquer) {
      await ecrire(main, c.id, attendu);
      await noterLaCopie(adresse, attendu.join(','));
    }
  }
  journal(`${comptes.length} compte(s) lus ; ${corriges} copie(s) ${appliquer ? 'rétablie(s)' : 'à rétablir'}.`);
  return corriges;
}
