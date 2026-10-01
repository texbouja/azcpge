import { describe, expect, it } from 'vitest';
import { cheminDuSite } from '@/lib/push-lien';

const ORIGINE = 'https://az.mpstar.ma';

describe('le lien d’un avis (0.04.3)', () => {
  it('garde un chemin, ou une adresse du site, comme chemin', () => {
    expect(cheminDuSite('/sis/fiche', ORIGINE)).toBe('/sis/fiche');
    expect(cheminDuSite('https://az.mpstar.ma/lms/cours/mp2/maths?vue=cahier', ORIGINE)).toBe('/lms/cours/mp2/maths?vue=cahier');
  });

  it('refuse une autre origine, même déguisée', () => {
    expect(cheminDuSite('https://ailleurs.example/piege', ORIGINE)).toBeNull();
    expect(cheminDuSite('//ailleurs.example/piege', ORIGINE)).toBeNull();
    expect(cheminDuSite('javascript:alert(1)', ORIGINE)).toBeNull();
    expect(cheminDuSite('', ORIGINE)).toBeNull();
  });
});
