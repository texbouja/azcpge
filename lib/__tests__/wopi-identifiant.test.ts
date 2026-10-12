import { describe, expect, it } from 'vitest';
import { idWopi, lireIdWopi } from '@/lib/wopi/identifiant';

describe('l’identifiant WOPI, unique sur la plateforme (0.50)', () => {
  it('deux comptes, même nœud : deux identifiants', () => {
    expect(idWopi('b', 'y')).not.toBe(idWopi('c', 'y'));
  });
  it('se relit en compte et nœud', () => {
    expect(lireIdWopi(idWopi('b', 'y'))).toEqual({ compte: 'b', noeud: 'y' });
  });
  it('un identifiant sans compte, ou incomplet, ne se lit pas', () => {
    expect(lireIdWopi('y')).toBeNull();
    expect(lireIdWopi('~y')).toBeNull();
    expect(lireIdWopi('b~')).toBeNull();
  });
});
