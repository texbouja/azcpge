import { describe, expect, it, vi } from 'vitest';

vi.mock('@/db/client', () => ({ baseSis: vi.fn() }));

import { reclamationOuverte } from '@/lib/sis/reclamations';

describe('une réclamation s’ouvre jusqu’au conseil', () => {
  it('sans conseil posé, elle s’ouvre', () => {
    expect(reclamationOuverte(null, '2026-10-01')).toBe(true);
  });

  it('avant le jour du conseil, tant qu’il délibère', () => {
    expect(reclamationOuverte({ etat: 'delibere', jour: '2026-11-30' }, '2026-11-29')).toBe(true);
  });

  it('le jour du conseil, elle est trop tard', () => {
    expect(reclamationOuverte({ etat: 'delibere', jour: '2026-11-30' }, '2026-11-30')).toBe(false);
  });

  it('appelé ou clos, le conseil ne la reçoit plus', () => {
    expect(reclamationOuverte({ etat: 'attente_validations', jour: '2026-11-30' }, '2026-11-01')).toBe(false);
    expect(reclamationOuverte({ etat: 'clos', jour: '2026-11-30' }, '2026-11-01')).toBe(false);
  });
});
