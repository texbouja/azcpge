import { describe, expect, it } from 'vitest';
import { ajustementLisible } from '@/lib/sis/configuration';

describe('ajustementLisible (0.22.21)', () => {
  it('« inactif » coupe l’ajustement', () => {
    expect(ajustementLisible('inactif')).toBe(false);
    expect(ajustementLisible(' inactif ')).toBe(false);
  });
  it('« actif », ou rien, le laisse en marche — la règle de 0.22.20', () => {
    expect(ajustementLisible('actif')).toBe(true);
    expect(ajustementLisible(undefined)).toBe(true);
    expect(ajustementLisible(null)).toBe(true);
  });
});
