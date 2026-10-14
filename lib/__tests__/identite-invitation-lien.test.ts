import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * **Le lien qui tient** (0.15.4) : relancer dans l'heure renvoie le même
 * lien ; au-delà, un lien neuf annule l'ancien (0.18).
 */
vi.mock('@/lib/identite/mode', () => ({ urlDuSocle: () => 'https://socle' }));
vi.mock('@/lib/identite/voir-comme', () => ({ estDeDemonstration: () => false }));

const HEURE = 3600 * 1000;
const SEPT_JOURS = 7 * 24 * HEURE;
let verifications: Array<{ identifier: string; value: string; expiresAt: Date }> = [];
const ctx = {
  internalAdapter: {
    findUserByEmail: async () => ({ user: { id: 'u' }, accounts: [] }),
    deleteAccount: vi.fn(),
    deleteUserSessions: vi.fn(),
    createVerificationValue: async (v: { identifier: string; value: string; expiresAt: Date }) => void verifications.push(v)
  },
  adapter: {
    findMany: async () => verifications,
    deleteMany: async () => void (verifications = [])
  }
};
vi.mock('@/lib/identite/auth', () => ({ identite: () => ({ $context: Promise.resolve(ctx) }) }));

const { lienDInvitation } = await import('@/lib/identite/invitation');

describe('lienDInvitation', () => {
  beforeEach(() => {
    verifications = [];
  });

  it('renvoie le lien émis il y a dix minutes', async () => {
    verifications = [{ identifier: 'reset-password:ancien', value: 'u', expiresAt: new Date(Date.now() + SEPT_JOURS - HEURE / 6) }];
    expect(await lienDInvitation('e@mpstar.ma', 'E')).toBe('https://socle/fr/invitation?jeton=ancien');
    expect(verifications).toHaveLength(1);
  });

  it('remplace un lien de la veille', async () => {
    verifications = [{ identifier: 'reset-password:ancien', value: 'u', expiresAt: new Date(Date.now() + SEPT_JOURS - 24 * HEURE) }];
    const lien = await lienDInvitation('e@mpstar.ma', 'E');
    expect(lien).not.toContain('ancien');
    expect(verifications.map((v) => v.identifier)).toEqual([`reset-password:${lien.split('jeton=')[1]}`]);
  });
});
