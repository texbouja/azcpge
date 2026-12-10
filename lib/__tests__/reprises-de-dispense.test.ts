import { describe, expect, it } from 'vitest';
import { reprisesLisibles } from '@/lib/sis/configuration';
import { cleDeDispense, lesReprises } from '@/lib/sis/dispenses';
import { vueParClasse } from '@/lib/sis/conseil';
import { rangsDesMoyennesGlobales } from '@/lib/sis/rangs-des-moyennes';
import type { Grille } from '@/lib/sis/moyennes';

describe('reprisesLisibles (0.04.15)', () => {
  it('lit des paires matière dispensée:matière reprise', () => {
    expect(reprisesLisibles(' cat:anglais , arabe:francais ')).toEqual({ cat: 'anglais', arabe: 'francais' });
  });
  it('ignore ce qui ne se lit pas, et une matière qui se reprendrait elle-même', () => {
    expect(reprisesLisibles('cat, :anglais, a:b:c, cat:cat')).toEqual({});
    expect(reprisesLisibles(null)).toEqual({});
  });
});

describe('lesReprises', () => {
  const dispenses = new Set([cleDeDispense('e', 'cat')]);
  const moyennes: Record<string, number | null> = { anglais: 14.5, cat: null };

  it('donne au dispensé la moyenne de la matière reprise', () => {
    expect(lesReprises(dispenses, 'e', { cat: 'anglais' }, (m) => moyennes[m])).toEqual(new Map([['cat', { de: 'anglais', moyenne: 14.5 }]]));
  });
  it('ne touche ni un élève qui n’est pas dispensé, ni une reprise sans moyenne', () => {
    expect(lesReprises(dispenses, 'f', { cat: 'anglais' }, (m) => moyennes[m]).size).toBe(0);
    expect(lesReprises(dispenses, 'e', { cat: 'anglais' }, () => null).size).toBe(0);
  });
});

describe('vueParClasse — une moyenne reprise', () => {
  it('ne compte ni au rang ni au repère de la matière, mais à la moyenne générale', () => {
    const v = vueParClasse([
      { personneId: 'a', classeId: 'mp1', matieres: [{ matiereId: 'cat', moyenne: 10 }], moyenneGenerale: 10 },
      { personneId: 'b', classeId: 'mp1', matieres: [{ matiereId: 'cat', moyenne: 18, reprise: 'Anglais' }], moyenneGenerale: 18 }
    ]);
    expect(v.rangsDeClasse.get('b\u0000cat')).toBeUndefined();
    expect(v.reperesDeClasse.get('mp1\u0000cat')).toEqual({ moyenne: 10, min: 10, max: 10 });
    expect(v.rangsGenerauxDeClasse.get('b')).toBe(1);
  });
});

describe('rangsDesMoyennesGlobales — une moyenne reprise', () => {
  const devoir = { id: 'd', libelle: 'd', jour: '2026-10-01', trimestre: 1, coefficient: '1', sansEchelle: false, rendu: true } as Grille['devoirs'][number];
  const grille = (matiereId: string, notes: Record<string, number>): Grille =>
    ({
      classeId: 'MP1',
      classe: 'MP1',
      matiereId,
      matiere: matiereId,
      devoirs: [{ ...devoir, id: `d-${matiereId}` }],
      eleves: Object.entries(notes).map(([personneId, n]) => ({ personneId, eleve: personneId, notes: { [`d-${matiereId}`]: n } }))
    }) as Grille;
  const toutes = [grille('anglais', { a: 8, b: 16 }), grille('cat', { a: 8 }), grille('maths', { a: 12, b: 10 })];
  const ponderations = [{ id: 'g', coefficients: { anglais: 1, cat: 2, maths: 1 } }];
  const niveaux = new Map([['MP1', 'MP']]);

  it('sans reprise, la matière dispensée sort de sa moyenne', () => {
    // a : (8 + 16 + 12) / 4 = 9 ; b : (16 + 10) / 2 = 13.
    expect(rangsDesMoyennesGlobales(toutes, niveaux, ponderations).get('b')!.g.classe).toEqual([1, 2]);
  });
  it('avec reprise, la CAT de b vaut son anglais, au coefficient de la CAT', () => {
    const dispenses = new Set([cleDeDispense('b', 'cat')]);
    // b : (16 + 2×16 + 10) / 4 = 14,5 — toujours devant a.
    const r = rangsDesMoyennesGlobales([grille('anglais', { a: 8, b: 16 }), grille('cat', { a: 18 }), grille('maths', { a: 12, b: 10 })], niveaux, ponderations, { dispenses, reprises: { cat: 'anglais' } });
    // a : (8 + 36 + 12) / 4 = 14 < 14,5.
    expect(r.get('b')!.g.classe).toEqual([1, 2]);
    expect(r.get('a')!.g.classe).toEqual([2, 2]);
  });
});
