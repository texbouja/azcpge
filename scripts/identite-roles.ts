/**
 * **Les rôles du socle, à la main** (chantier 0.15, lot 9).
 *
 *   npx tsx scripts/identite-roles.ts reprendre [--appliquer]
 *       reprend dans le socle les rôles que portent les comptes de Stalwart —
 *       une fois, avant le basculement ; dit ce qu'il ferait sans --appliquer.
 *   npx tsx scripts/identite-roles.ts poser --adresse a@centre --roles staff,tutor
 *       pose les rôles d'un compte ; remplace `basculer-roles.mjs`.
 *
 * Stalwart se lit sous les identifiants de qui exécute (`STALWART_URL`,
 * `STALWART_USER`, `STALWART_PASSWORD`, comme `stalwart-cli`) ; le socle, par
 * son environnement (`IDENTITE_URL`, `IDENTITE_SECRET`, `SIS_DATABASE_URL`).
 */
import { lireLeChampRole, poserLesRoles, rolesDuSocle } from '@/lib/identite/roles';

function argument(nom: string): string | undefined {
  const i = process.argv.indexOf(`--${nom}`);
  return i > 0 ? process.argv[i + 1] : undefined;
}

const X = ['urn:ietf:params:jmap:core', 'urn:stalwart:jmap'];

async function stalwart(calls: unknown[]): Promise<Array<[string, Record<string, unknown>, string]>> {
  const url = process.env.STALWART_URL;
  const auth = 'Basic ' + Buffer.from(`${process.env.STALWART_USER}:${process.env.STALWART_PASSWORD}`).toString('base64');
  if (!url || !process.env.STALWART_USER || !process.env.STALWART_PASSWORD) throw new Error('STALWART_URL, STALWART_USER ou STALWART_PASSWORD manque.');
  const r = await fetch(`${url}/jmap/`, { method: 'POST', headers: { authorization: auth, 'content-type': 'application/json' }, body: JSON.stringify({ using: X, methodCalls: calls }) });
  if (!r.ok) throw new Error(`Stalwart a répondu ${r.status}.`);
  return (await r.json()).methodResponses;
}

interface Compte {
  '@type'?: string;
  emailAddress?: string;
  description?: string | null;
  roles?: { '@type'?: string; roleIds?: Record<string, boolean> };
}

async function reprendre(appliquer: boolean) {
  const session = await (await fetch(`${process.env.STALWART_URL}/jmap/session`, { headers: { authorization: 'Basic ' + Buffer.from(`${process.env.STALWART_USER}:${process.env.STALWART_PASSWORD}`).toString('base64') } })).json();
  const accountId = session.primaryAccounts['urn:stalwart:jmap'];
  const [[, q], [, g], [, roles]] = await stalwart([
    ['x:Account/query', { accountId, limit: 5000 }, 'q'],
    ['x:Account/get', { accountId, '#ids': { resultOf: 'q', name: 'x:Account/query', path: '/ids' }, properties: ['emailAddress', 'description', 'roles'] }, 'g'],
    ['x:Role/get', { accountId, ids: null, properties: ['description'] }, 'r'],
  ]);
  void q;
  const nomDuRole = new Map((roles.list as Array<{ id: string; description?: string }>).map((r) => [r.id, (r.description ?? '').trim()]));
  const comptes = (g.list as Compte[]).filter((c) => c['@type'] !== 'Group' && c.emailAddress);

  let changes = 0;
  let sans = 0;
  for (const c of comptes) {
    const ids = c.roles?.['@type'] === 'Custom' ? Object.keys(c.roles.roleIds ?? {}) : [];
    const voulus = lireLeChampRole(ids.map((id) => nomDuRole.get(id) ?? '').join(','));
    if (voulus.length === 0) {
      sans += 1;
      continue;
    }
    const adresse = c.emailAddress as string;
    const actuels = await rolesDuSocle(adresse);
    if (actuels.join(',') === voulus.join(',')) continue;
    changes += 1;
    console.log(`  ${adresse} : ${actuels.join(',') || '—'} → ${voulus.join(',')}`);
    if (appliquer) await poserLesRoles(adresse, c.description || adresse, voulus);
  }
  console.log(`${comptes.length} comptes lus ; ${changes} à reprendre ; ${sans} sans rôle du centre (laissés).`);
  if (!appliquer && changes) console.log('Rien n’a été écrit. Relancer avec --appliquer.');
}

async function main() {
  const commande = process.argv[2];
  if (commande === 'reprendre') return reprendre(process.argv.includes('--appliquer'));
  if (commande === 'poser') {
    const adresse = argument('adresse');
    const roles = argument('roles');
    if (!adresse || roles === undefined) throw new Error('usage : poser --adresse <adresse> --roles <r1,r2>');
    const change = await poserLesRoles(adresse, argument('nom') ?? adresse, roles.split(','));
    console.log(`${adresse} : ${(await rolesDuSocle(adresse)).join(',') || '—'}${change ? '' : ' (inchangé)'}`);
    return;
  }
  throw new Error('commandes : reprendre [--appliquer] | poser --adresse … --roles …');
}

main().then(
  () => process.exit(0),
  (erreur) => {
    console.error(erreur instanceof Error ? erreur.message : erreur);
    process.exit(1);
  },
);
