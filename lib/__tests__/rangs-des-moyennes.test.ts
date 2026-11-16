import { describe, expect, it } from 'vitest';
import { rangsDesMoyennes, rangsDesMoyennesGlobales } from '@/lib/sis/rangs-des-moyennes';
import type { Grille } from '@/lib/sis/moyennes';

const devoir = (id: string, trimestre: number | null, coefficient = '1') =>
  ({ id, libelle: id, jour: '2026-10-01', trimestre, coefficient, sansEchelle: false, rendu: true }) as Grille['devoirs'][number];

const grille = (classeId: string, notes: Record<string, Record<string, number>>, devoirs = [devoir('d1', 1), devoir('d2', 2)]): Grille =>
  ({
    classeId,
    classe: classeId,
    matiereId: 'maths',
    matiere: 'Maths',
    devoirs,
    eleves: Object.entries(notes).map(([personneId, n]) => ({ personneId, eleve: personneId, notes: n }))
  }) as Grille;

const niveaux = new Map([
  ['MP1', 'MP'],
  ['MP2', 'MP']
]);

describe('rangsDesMoyennes', () => {
  const toutes = [
    grille('MP1', { a: { d1: 12, d2: 14 }, b: { d1: 10, d2: 10 } }),
    grille('MP2', { c: { d1: 16, d2: 16 }, d: { d1: 10, d2: 10 }, e: {} })
  ];
  const rangs = rangsDesMoyennes(toutes, niveaux);

  it('classe chacun dans sa classe et dans le niveau', () => {
    const mp1 = rangs.get('MP1\u0000maths')!;
    expect(mp1[''].a).toEqual({ classe: [1, 2], niveau: [2, 4] });
    expect(mp1[''].b).toEqual({ classe: [2, 2], niveau: [3, 4] });
    expect(rangs.get('MP2\u0000maths')![''].c).toEqual({ classe: [1, 2], niveau: [1, 4] });
  });

  it('donne le même rang aux ex æquo, et ne classe pas qui n’a pas de moyenne', () => {
    const mp2 = rangs.get('MP2\u0000maths')!;
    expect(mp2[''].d.niveau).toEqual([3, 4]);
    expect(mp2[''].e).toBeUndefined();
  });

  it('classe aussi par trimestre', () => {
    const mp1 = rangs.get('MP1\u0000maths')!;
    expect(mp1['1'].a.niveau).toEqual([2, 4]);
    expect(mp1['2'].a.niveau).toEqual([2, 4]);
    expect(mp1['2'].b.classe).toEqual([2, 2]);
  });

  it('ne mêle pas deux niveaux', () => {
    const r = rangsDesMoyennes([grille('MP1', { a: { d1: 12 } }), grille('MPSI1', { z: { d1: 18 } })], new Map([['MP1', 'MP'], ['MPSI1', 'MPSI']]));
    expect(r.get('MP1\u0000maths')![''].a.niveau).toEqual([1, 1]);
  });
});

describe('rangsDesMoyennesGlobales', () => {
  const maths = (classeId: string, notes: Record<string, number>) => ({ ...grille(classeId, Object.fromEntries(Object.entries(notes).map(([k, v]) => [k, { d1: v }])), [devoir('d1', 1)]), matiereId: 'maths' }) as Grille;
  const physique = (classeId: string, notes: Record<string, number>) => ({ ...maths(classeId, notes), matiereId: 'physique' }) as Grille;
  const toutes = [maths('MP1', { a: 18, b: 10 }), physique('MP1', { a: 6, b: 12 }), maths('MP2', { c: 12 }), physique('MP2', { c: 12 })];

  it('classe la moyenne simple, et la pondérée selon la grille', () => {
    const r = rangsDesMoyennesGlobales(toutes, niveaux, [
      { id: '', coefficients: null },
      { id: 'g', coefficients: { maths: 3, physique: 1 } }
    ]);
    // Simple : a 12, b 11, c 12 → a et c ex æquo.
    expect(r.get('a')!['']).toEqual({ classe: [1, 2], niveau: [1, 3] });
    expect(r.get('b')!['']).toEqual({ classe: [2, 2], niveau: [3, 3] });
    // Pondérée : a 15, b 10,5, c 12.
    expect(r.get('a')!.g.niveau).toEqual([1, 3]);
    expect(r.get('c')!.g.niveau).toEqual([2, 3]);
  });
});
