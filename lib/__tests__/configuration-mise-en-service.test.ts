import { describe, expect, it } from 'vitest';
import { cleDeMiseEnServiceDe, laPlusTardive } from '@/lib/sis/configuration';

describe('la mise en service d’une personne (11 nov. 2026)', () => {
  it('la plus tardive l’emporte, l’une ou l’autre absente', () => {
    expect(laPlusTardive('2026-10-26', '2026-11-02')).toBe('2026-11-02');
    expect(laPlusTardive('2026-11-02', '2026-10-26')).toBe('2026-11-02');
    expect(laPlusTardive('2026-10-26', null)).toBe('2026-10-26');
    expect(laPlusTardive(null, '2026-11-02')).toBe('2026-11-02');
    expect(laPlusTardive(null, null)).toBeNull();
  });
  it('se range sous sa clé, à côté de celle du centre', () => {
    expect(cleDeMiseEnServiceDe('p1')).toBe('mise_en_service:p1');
  });
});
