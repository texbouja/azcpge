import { describe, expect, it, vi } from 'vitest';

vi.mock('@/db/client', () => ({ baseSis: vi.fn() }));
vi.mock('@/lib/identite/jeton', () => ({ jetonAuNomDe: vi.fn() }));
vi.mock('@/lib/auth/session-secret', () => ({ getSessionSecret: () => 'x'.repeat(32), hasSessionSecret: () => true }));

import { droitsDuPorteur } from '@/lib/wopi/porteur';
import { mintWopiToken, verifyWopiToken } from '@/lib/wopi/token';

const porteur = (roles: string[], plus: { ferme?: boolean; regarde?: boolean } = {}) => ({ roles, ferme: false, regarde: false, ...plus });

describe('droitsDuPorteur', () => {
  it('les professeurs, le staff et le superStaff ont l’éditeur : ils ouvrent et écrivent (Sadik, 11 oct.)', () => {
    for (const r of ['tutor', 'staff', 'superStaff']) expect(droitsDuPorteur(porteur([r]), true)).toEqual({ ouvrir: true, bureautique: true, ecrire: true });
  });

  it('l’élève et l’administrateur ouvrent en lecture seule, sans l’éditeur (Sadik, 6 nov.)', () => {
    expect(droitsDuPorteur(porteur(['eleve']), true)).toEqual({ ouvrir: true, bureautique: false, ecrire: false });
    expect(droitsDuPorteur(porteur(['admin']), true)).toEqual({ ouvrir: true, bureautique: false, ecrire: false });
  });

  it('un compte fermé n’ouvre plus', () => {
    expect(droitsDuPorteur(porteur(['tutor'], { ferme: true }), true)).toEqual({ ouvrir: false, bureautique: false, ecrire: false });
    expect(droitsDuPorteur(porteur(['eleve'], { ferme: true }), false)).toEqual({ ouvrir: false, bureautique: false, ecrire: false });
  });

  it('un document partagé en lecture s’ouvre en lecture', () => {
    expect(droitsDuPorteur(porteur(['tutor']), false)).toEqual({ ouvrir: true, bureautique: true, ecrire: false });
  });

  it('en voir comme, on lit sans écrire', () => {
    expect(droitsDuPorteur(porteur(['tutor'], { regarde: true }), true)).toEqual({ ouvrir: true, bureautique: true, ecrire: false });
  });
});

describe('le laissez-passer sous l’identité du socle', () => {
  const base = { serverUrl: 'http://stalwart:8080', username: 'prof@mpstar.ma', accountId: 'a', fileId: 'f1', canWrite: true, origin: 'https://az.mpstar.ma' };

  it('porte le compte, non la clé de Files', () => {
    const { token } = mintWopiToken({ ...base, sujet: 'u1', regarde: false });
    const lu = verifyWopiToken(token, 'f1');
    expect(lu?.sujet).toBe('u1');
    expect(lu?.authHeader).toBeUndefined();
  });

  it('sans compte ni clé, il ne vaut rien', () => {
    const { token } = mintWopiToken(base);
    expect(verifyWopiToken(token, 'f1')).toBeNull();
  });
});
