import { describe, expect, it } from 'vitest';
import { ACCUEIL, accueilDe, ecranParDefaut, estUnePage, sansLaLangue } from '@/lib/accueil';

describe('accueilDe', () => {
  it('rien de choisi : la porte, qui suit le rôle', () => {
    expect(accueilDe(null)).toBe(ACCUEIL);
    expect(accueilDe('')).toBe(ACCUEIL);
  });

  it('un écran d’accueil se garde ; tout autre chemin rend la porte', () => {
    expect(accueilDe('/sis/taches')).toBe('/sis/taches');
    expect(accueilDe('/lms')).toBe('/lms');
    expect(accueilDe('/lms/colles')).toBe(ACCUEIL);
    expect(accueilDe('/')).toBe(ACCUEIL);
    expect(accueilDe('https://ailleurs.example')).toBe(ACCUEIL);
    expect(accueilDe('//ailleurs.example')).toBe(ACCUEIL);
    expect(accueilDe('/settings')).toBe(ACCUEIL);
  });
});

describe('ecranParDefaut', () => {
  it('le rôle le plus haut décide', () => {
    expect(ecranParDefaut(['admin', 'staff'])).toBe('eleves');
    expect(ecranParDefaut(['superStaff'])).toBe('classes');
    expect(ecranParDefaut(['staff', 'tutor'])).toBe('classes');
    expect(ecranParDefaut(['tutor'])).toBe('taches');
    expect(ecranParDefaut(['eleve'])).toBe('publications');
    expect(ecranParDefaut([])).toBe('fiche');
  });
});

describe('estUnePage', () => {
  it('les pages de passage ne sont pas des écrans où revenir', () => {
    expect(estUnePage('/login')).toBe(false);
    expect(estUnePage('/invitation/abc')).toBe(false);
    expect(estUnePage('/auth/callback')).toBe(false);
    expect(estUnePage('/settings')).toBe(false);
    expect(estUnePage('/accueil')).toBe(false);
    expect(estUnePage('/sis/fiche')).toBe(true);
    expect(estUnePage('/')).toBe(true);
  });
});

describe('sansLaLangue', () => {
  it('retire la langue que le routeur rajouterait', () => {
    expect(sansLaLangue('/en/login')).toBe('/login');
    expect(sansLaLangue('/fr/sis/fiche?x=1')).toBe('/sis/fiche?x=1');
    expect(sansLaLangue('/fr')).toBe('/');
    expect(sansLaLangue('/sis/fiche')).toBe('/sis/fiche');
    expect(sansLaLangue('/de/x')).toBe('/de/x');
  });

  it('une page de connexion préfixée n’est pas un écran où revenir', () => {
    expect(estUnePage('/en/login')).toBe(false);
    expect(estUnePage('/fr/settings')).toBe(false);
  });
});
