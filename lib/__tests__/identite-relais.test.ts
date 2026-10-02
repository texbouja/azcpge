import { estUnJetonVoirComme } from '@/lib/identite/jeton';
import { describe, expect, it } from 'vitest';
import { bornerLesMotsDePasseDApplication, cheminJmap, ecritDesRoles, horsDeLaVue } from '@/lib/identite/relais-jmap';

describe('identité (0.15) — les chemins que le relais laisse passer vers Stalwart', () => {
  it('ceux de JMAP', () => {
    for (const c of ['/.well-known/jmap', '/jmap', '/jmap/', '/jmap/session', '/jmap/upload/h/', '/jmap/eventsource/', '/jmap/download/h/Gabc/rapport.pdf']) {
      expect(cheminJmap(c), c).toBe(true);
    }
  });
  it('aucun autre — une sonde bannirait l’adresse de tout le centre', () => {
    for (const c of ['/jmap/wp-login.php', '/jmap/admin', '/jmap/download/../../wp-admin', '/jmap/upload/a/b/c', '/api/jmap', '/jmapx']) {
      expect(cheminJmap(c), c).toBe(false);
    }
  });
});

describe('identité (0.15) — le relais refuse l’écriture des rôles', () => {
  const appel = (m: string, args: object) => ({ methodCalls: [[m, args, '0']] });
  it('un compte dont on change les rôles, ou un rôle qu’on écrit', () => {
    expect(ecritDesRoles(appel('x:Account/set', { update: { b: { roles: { '@type': 'Custom', roleIds: { n: true } } } } }))).toBe(true);
    expect(ecritDesRoles(appel('x:Account/set', { create: { c: { name: 'x', roles: {} } } }))).toBe(true);
    expect(ecritDesRoles(appel('x:Account/set', { update: { b: { 'roles/roleIds/n': true } } }))).toBe(true);
    expect(ecritDesRoles(appel('x:Role/set', { update: { m: {} } }))).toBe(true);
  });
  it('le reste passe : un compte sans rôle, le courrier, un mot de passe d’application', () => {
    expect(ecritDesRoles(appel('x:Account/set', { update: { b: { description: 'x' } } }))).toBe(false);
    expect(ecritDesRoles(appel('Email/set', { update: { m: { keywords: {} } } }))).toBe(false);
    expect(ecritDesRoles(appel('x:AppPassword/set', { create: { t: { description: 'x' } } }))).toBe(false);
    expect(ecritDesRoles(appel('x:Role/get', { ids: null }))).toBe(false);
    expect(ecritDesRoles(null)).toBe(false);
  });
});

describe('identité (0.15, lot 11) — un mot de passe d’application n’administre pas', () => {
  it('créé sans aucune permission sys*, quoi que demande le navigateur', () => {
    const corps = { methodCalls: [['x:AppPassword/set', { create: { t: { description: 'Thunderbird', permissions: { '@type': 'Inherit' } } } }, 'a']] };
    const p = (bornerLesMotsDePasseDApplication(corps) as typeof corps).methodCalls[0][1] as unknown as { create: { t: { permissions: { '@type': string; permissions: Record<string, boolean> } } } };
    expect(p.create.t.permissions['@type']).toBe('Disable');
    expect(p.create.t.permissions.permissions.sysAccountUpdate).toBe(true);
    expect(Object.keys(p.create.t.permissions.permissions).length).toBeGreaterThan(400);
  });
  it('ses permissions ne se rouvrent pas ; le reste passe', () => {
    const corps = { methodCalls: [['x:AppPassword/set', { update: { b: { description: 'x', permissions: { '@type': 'Inherit' } } } }, 'a'], ['Email/set', { update: { m: { permissions: 1 } } }, 'e']] };
    const sortie = bornerLesMotsDePasseDApplication(corps) as typeof corps;
    expect(sortie.methodCalls[0][1]).toEqual({ update: { b: { description: 'x' } } });
    expect(sortie.methodCalls[1][1]).toEqual({ update: { m: { permissions: 1 } } });
  });
});

describe('voir comme : le périmètre du relais (0.16)', () => {
  it('la session et les identités passent', () => {
    expect(horsDeLaVue({ using: [], methodCalls: [['Identity/get', { accountId: 'a' }, '0'], ['Core/echo', {}, '1']] })).toBeNull();
  });

  it('le courrier, les contacts, les fichiers à soi : refusés, méthode par méthode', () => {
    const refus = horsDeLaVue({ methodCalls: [['Mailbox/get', {}, 'm'], ['Identity/get', {}, 'i'], ['Email/query', {}, 'e']] });
    expect(refus?.methodResponses).toEqual([
      ['error', { type: 'forbidden', description: 'voir_comme' }, 'm'],
      ['error', { type: 'forbidden', description: 'voir_comme' }, 'i'],
      ['error', { type: 'forbidden', description: 'voir_comme' }, 'e']
    ]);
    for (const m of ['ContactCard/get', 'CalendarEvent/query', 'FileNode/get', 'x:Account/set', 'Email/set']) {
      expect(horsDeLaVue({ methodCalls: [[m, {}, '0']] })).not.toBeNull();
    }
  });

  it('le jeton opaque se reconnaît ; un vrai jeton, non', () => {
    expect(estUnJetonVoirComme('Bearer voir-comme.123')).toBe(true);
    expect(estUnJetonVoirComme('Bearer eyJhbGciOi')).toBe(false);
    expect(estUnJetonVoirComme(null)).toBe(false);
  });
});
