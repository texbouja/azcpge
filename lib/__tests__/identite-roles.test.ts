import { describe, expect, it } from 'vitest';
import { lireLeChampRole } from '@/lib/identite/roles';
import { rolesSelonLeSocle } from '@/lib/sis/roles';
import { estUnCompteDeFonction } from '@/lib/identite/fonctions';

describe('identité (0.15, lot 9) — les rôles du socle', () => {
  it('le champ se lit en noms du centre, sans doublon ni intrus', () => {
    expect(lireLeChampRole('staff, superStaff')).toEqual(['staff', 'superStaff']);
    expect(lireLeChampRole('aucun')).toEqual([]);
    expect(lireLeChampRole('user,admin,admin')).toEqual(['admin']);
    expect(lireLeChampRole(null)).toEqual([]);
  });

  it('les paliers de toujours : l’annuaire rend ses rôles, la base nomme le palier base', async () => {
    const jamais = async () => {
      throw new Error('le métier ne se consulte pas ici');
    };
    expect(await rolesSelonLeSocle(['superStaff'], jamais)).toEqual(['superStaff']);
    expect(await rolesSelonLeSocle(['staff', 'tutor'], jamais)).toEqual(['staff', 'tutor']);
    expect(await rolesSelonLeSocle(['eleve'], async () => true)).toEqual(['tutor']);
    expect(await rolesSelonLeSocle(['tutor'], async () => false)).toEqual(['eleve']);
    expect(await rolesSelonLeSocle([], jamais)).toEqual([]);
  });

  it('les rôles de fonction (0.15.8) passent tels quels, et seuls font un compte de fonction', async () => {
    const jamais = async () => {
      throw new Error('le métier ne se consulte pas ici');
    };
    expect(lireLeChampRole('fonction-restauration,fonction-,Fonction-x')).toEqual(['fonction-restauration']);
    expect(await rolesSelonLeSocle(['fonction-restauration'], jamais)).toEqual(['fonction-restauration']);
    expect(await rolesSelonLeSocle(['eleve', 'fonction-restauration'], async () => false)).toEqual(['eleve', 'fonction-restauration']);
    expect(estUnCompteDeFonction(['fonction-restauration'])).toBe(true);
    expect(estUnCompteDeFonction(['fonction-restauration', 'staff'])).toBe(false);
    expect(estUnCompteDeFonction([])).toBe(false);
  });
});
