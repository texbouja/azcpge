import { describe, expect, it } from 'vitest';
import { cheminJmap, ecritDesRoles } from '@/lib/identite/relais-jmap';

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
