import { describe, expect, it } from 'vitest';
import { apresLaMiseEnService } from '@/lib/taches-dues/reglages';

describe('apresLaMiseEnService', () => {
  it('la borne ne remonte pas avant le lancement', () => {
    expect(apresLaMiseEnService('2026-09-28 00:00:00', '2026-10-05')).toBe('2026-10-05 00:00:00');
    expect(apresLaMiseEnService('2026-10-12 00:00:00', '2026-10-05')).toBe('2026-10-12 00:00:00');
    expect(apresLaMiseEnService('2026-10-06T09:00', '2026-10-05')).toBe('2026-10-06T09:00');
  });

  it('sans mise en service, la borne reste', () => {
    expect(apresLaMiseEnService('2026-09-28 00:00:00', null)).toBe('2026-09-28 00:00:00');
  });
});
