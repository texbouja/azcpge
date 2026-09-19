import { describe, it, expect } from 'vitest';
import { PREMIERE_ANNEE, seSaisit, statutAffiche, statutAStocker } from '@/lib/sis/cursus';

// Le statut de cursus qualifie la deuxième année. La première n'en a qu'un,
// et il se déduit de la classe : on ne double pas la première année en CPGE.

describe('la première année se déduit, elle ne se saisit pas', () => {
  it('un élève de MPSI est 1/2, sans rien avoir stocké', () => {
    expect(statutAffiche(1, null)).toBe(PREMIERE_ANNEE);
  });

  it('elle ne se propose pas à la saisie', () => {
    expect(seSaisit(1)).toBe(false);
  });

  it('et rien ne s’écrit, même si on l’envoie', () => {
    // Deux sources pour une même vérité finissent par se contredire : la
    // classe reste seule à dire l'année de cycle.
    expect(statutAStocker(1, '3/2')).toBeNull();
  });
});

describe('la deuxième année se qualifie', () => {
  it('sans mention, elle ne se devine pas', () => {
    // On a d'abord présumé « 3/2 », le cas le plus fréquent. Mais un élève
    // peut intégrer le centre directement en 3/2, 5/2 ou 7/2 : une présomption
    // affichée comme un fait devient indiscernable d'une saisie.
    expect(statutAffiche(2, null)).toBeNull();
  });

  it('un cube et un bicarré se disent', () => {
    expect(statutAffiche(2, '5/2')).toBe('5/2');
    expect(statutAffiche(2, '7/2')).toBe('7/2');
  });

  it('elle se saisit, et seulement elle', () => {
    expect(seSaisit(2)).toBe(true);
    expect(statutAStocker(2, '5/2')).toBe('5/2');
  });

  it('une valeur hors du vocabulaire ne s’écrit pas', () => {
    expect(statutAStocker(2, '9/2')).toBeNull();
    expect(statutAStocker(2, '1/2')).toBeNull();
  });
});

describe('un candidat n’a pas de cursus, il en attend un', () => {
  it('sans classe, rien à dire', () => {
    expect(statutAffiche(null, null)).toBeNull();
    expect(statutAffiche(undefined, '3/2')).toBeNull();
  });
});
