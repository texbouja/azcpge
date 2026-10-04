import { describe, expect, it } from 'vitest';
import { ACCUEIL, accueilDe, estUnePage } from '@/lib/accueil';

describe('accueilDe', () => {
  it('rien de choisi : la porte du socle', () => {
    expect(accueilDe(null)).toBe(ACCUEIL);
    expect(accueilDe('')).toBe(ACCUEIL);
  });

  it('un écran de la plateforme, tel que choisi', () => {
    expect(accueilDe('/sis/taches')).toBe('/sis/taches');
    expect(accueilDe('/lms/colles')).toBe('/lms/colles');
    expect(accueilDe('/')).toBe('/');
  });

  it('hors du site, ou une page qui n’en est pas une : la porte', () => {
    expect(accueilDe('https://ailleurs.example')).toBe(ACCUEIL);
    expect(accueilDe('//ailleurs.example')).toBe(ACCUEIL);
    expect(accueilDe('/settings')).toBe(ACCUEIL);
    expect(accueilDe('/login?x=1')).toBe(ACCUEIL);
  });
});

describe('estUnePage', () => {
  it('les pages de passage ne sont pas des écrans où revenir', () => {
    expect(estUnePage('/login')).toBe(false);
    expect(estUnePage('/invitation/abc')).toBe(false);
    expect(estUnePage('/auth/callback')).toBe(false);
    expect(estUnePage('/settings')).toBe(false);
    expect(estUnePage('/sis/fiche')).toBe(true);
    expect(estUnePage('/')).toBe(true);
  });
});
