import { describe, expect, it } from 'vitest';
import { fonctionsNommables, roleMetier } from '@/lib/sis/fonctions';

describe('qui nomme à quelle fonction', () => {
  it('la direction, par l’administrateur applicatif seul', () => {
    expect(fonctionsNommables(['admin'])).toEqual(['staff', 'superStaff']);
    expect(fonctionsNommables(['superStaff'])).toEqual(['staff']);
  });
  it('ni la scolarité ni les autres ne nomment', () => {
    expect(fonctionsNommables(['staff'])).toEqual([]);
    expect(fonctionsNommables(['tutor'])).toEqual([]);
    expect(fonctionsNommables([])).toEqual([]);
  });
});

describe('le rôle poussé', () => {
  const fonctions = new Map([['bakal.najia', 'superStaff' as const]]);
  it('la fonction l’emporte', () => {
    expect(roleMetier('bakal.najia@mpstar.ma', false, fonctions, true)).toBe('superStaff');
  });
  it('une personne d’Administration sans fonction est de la scolarité, jamais élève', () => {
    expect(roleMetier('nouveau@mpstar.ma', false, fonctions, true)).toBe('staff');
    expect(roleMetier('nouveau@mpstar.ma', false, fonctions)).toBe('eleve');
    expect(roleMetier('prof@mpstar.ma', true, fonctions)).toBe('tutor');
  });
});
