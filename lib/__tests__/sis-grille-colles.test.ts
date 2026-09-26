import { describe, it, expect } from 'vitest';
import { lireRubriques, maximumLu, totalDesMaxima } from '@/lib/sis/grille-colles';

describe('la grille des colles, lue', () => {
  it('prend les rubriques telles qu’écrites, libellés rognés', () => {
    const lu = lireRubriques([
      { id: 'r1', libelle: ' Maîtrise du cours ', maximum: '8' },
      { libelle: 'Initiative', maximum: '2,5' }
    ]);

    expect(lu).toEqual({
      ok: true,
      rubriques: [
        { id: 'r1', libelle: 'Maîtrise du cours', maximum: '8' },
        { libelle: 'Initiative', maximum: '2.5' }
      ]
    });
  });

  it('une liste vide retire la matière', () => {
    expect(lireRubriques([])).toEqual({ ok: true, rubriques: [] });
  });

  it('refuse un libellé vide, un doublon, un maximum nul ou illisible', () => {
    expect(lireRubriques([{ libelle: '  ', maximum: '4' }])).toMatchObject({ ok: false, error: 'rubrique_sans_libelle', rang: 0 });
    expect(
      lireRubriques([
        { libelle: 'Cours', maximum: '4' },
        { libelle: 'cours', maximum: '4' }
      ])
    ).toMatchObject({ ok: false, error: 'rubrique_en_double', rang: 1 });
    expect(lireRubriques([{ libelle: 'Cours', maximum: '0' }])).toMatchObject({ error: 'rubrique_maximum_invalide' });
    expect(lireRubriques([{ libelle: 'Cours', maximum: '-2' }])).toMatchObject({ error: 'rubrique_maximum_invalide' });
    expect(lireRubriques([{ libelle: 'Cours', maximum: 'huit' }])).toMatchObject({ error: 'rubrique_maximum_invalide' });
    expect(lireRubriques('Cours')).toMatchObject({ ok: false, error: 'rubriques_illisibles' });
  });

  it('un maximum a deux décimales au plus', () => {
    expect(maximumLu('1.25')).toBe('1.25');
    expect(maximumLu('1.255')).toBeNull();
    expect(maximumLu(4)).toBe('4');
    expect(maximumLu('08')).toBe('8');
  });

  it('la note maximale est la somme des maxima, sans dérive', () => {
    expect(totalDesMaxima([{ maximum: '2.5' }, { maximum: '2.5' }, { maximum: '15' }])).toBe(20);
    expect(totalDesMaxima([{ maximum: '0.1' }, { maximum: '0.2' }])).toBe(0.3);
    expect(totalDesMaxima([])).toBe(0);
  });
});
