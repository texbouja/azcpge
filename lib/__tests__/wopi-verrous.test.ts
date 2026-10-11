import { describe, expect, it, vi } from 'vitest';

vi.mock('@/db/client', () => ({ baseSis: vi.fn() }));

import { deciderDuVerrou } from '@/lib/wopi/verrous';

describe('deciderDuVerrou — Lock', () => {
  it('pose sur un document libre', () => {
    expect(deciderDuVerrou(null, { operation: 'LOCK', verrou: 'A' })).toEqual({ statut: 200, effet: { genre: 'poser', verrou: 'A' } });
  });
  it('prolonge son propre verrou', () => {
    expect(deciderDuVerrou('A', { operation: 'LOCK', verrou: 'A' })).toEqual({ statut: 200, effet: { genre: 'prolonger' } });
  });
  it('refuse un autre verrou, en disant celui en place', () => {
    expect(deciderDuVerrou('A', { operation: 'LOCK', verrou: 'B' })).toEqual({ statut: 409, enTete: 'A', effet: { genre: 'aucun' } });
  });
  it('sans verrou, ou trop long : 400', () => {
    expect(deciderDuVerrou(null, { operation: 'LOCK', verrou: '' }).statut).toBe(400);
    expect(deciderDuVerrou(null, { operation: 'LOCK', verrou: 'x'.repeat(1025) }).statut).toBe(400);
  });
  it('UnlockAndRelock : l’ancien doit être en place', () => {
    expect(deciderDuVerrou('A', { operation: 'LOCK', verrou: 'B', ancien: 'A' })).toEqual({ statut: 200, effet: { genre: 'poser', verrou: 'B' } });
    expect(deciderDuVerrou('C', { operation: 'LOCK', verrou: 'B', ancien: 'A' })).toEqual({ statut: 409, enTete: 'C', effet: { genre: 'aucun' } });
    expect(deciderDuVerrou(null, { operation: 'LOCK', verrou: 'B', ancien: 'A' })).toEqual({ statut: 409, enTete: '', effet: { genre: 'aucun' } });
  });
});

describe('deciderDuVerrou — RefreshLock, Unlock, GetLock', () => {
  it('prolonge ou retire son verrou', () => {
    expect(deciderDuVerrou('A', { operation: 'REFRESH_LOCK', verrou: 'A' }).effet).toEqual({ genre: 'prolonger' });
    expect(deciderDuVerrou('A', { operation: 'UNLOCK', verrou: 'A' }).effet).toEqual({ genre: 'retirer' });
  });
  it('sur un document libre : 409, en-tête vide', () => {
    expect(deciderDuVerrou(null, { operation: 'REFRESH_LOCK', verrou: 'A' })).toEqual({ statut: 409, enTete: '', effet: { genre: 'aucun' } });
    expect(deciderDuVerrou(null, { operation: 'UNLOCK', verrou: 'A' })).toEqual({ statut: 409, enTete: '', effet: { genre: 'aucun' } });
  });
  it('GetLock dit le verrou en place, ou rien', () => {
    expect(deciderDuVerrou('A', { operation: 'GET_LOCK', verrou: '' })).toEqual({ statut: 200, enTete: 'A', effet: { genre: 'aucun' } });
    expect(deciderDuVerrou(null, { operation: 'GET_LOCK', verrou: '' })).toEqual({ statut: 200, enTete: '', effet: { genre: 'aucun' } });
  });
});

describe('deciderDuVerrou — PutFile', () => {
  it('écrit sous son verrou', () => {
    expect(deciderDuVerrou('A', { operation: 'PUT', verrou: 'A', taille: 10 }).statut).toBe(200);
  });
  it('refuse sous le verrou d’un autre', () => {
    expect(deciderDuVerrou('A', { operation: 'PUT', verrou: 'B', taille: 10 })).toEqual({ statut: 409, enTete: 'A', effet: { genre: 'aucun' } });
  });
  it('sans verrou : un document vide s’écrit, un autre non', () => {
    expect(deciderDuVerrou(null, { operation: 'PUT', verrou: '', taille: 0 }).statut).toBe(200);
    expect(deciderDuVerrou(null, { operation: 'PUT', verrou: '', taille: 10 })).toEqual({ statut: 409, enTete: '', effet: { genre: 'aucun' } });
    expect(deciderDuVerrou(null, { operation: 'PUT', verrou: '' }).statut).toBe(409);
  });
});
