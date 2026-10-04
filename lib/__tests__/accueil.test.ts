import { describe, expect, it } from 'vitest';
import { ACCUEIL, accueilDe } from '@/lib/accueil';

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
