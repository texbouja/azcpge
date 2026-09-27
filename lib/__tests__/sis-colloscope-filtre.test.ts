import { describe, expect, it } from 'vitest';
import { lignesFiltrees, repond, SANS_COLLEUR } from '@/lib/sis/colloscope-filtre';

const LIGNES = [
  { rang: 1, creneaux: [{ matiereId: 'maths', colleurId: 'p1' }, { matiereId: 'francais', colleurId: 'p2' }] },
  { rang: 2, creneaux: [{ matiereId: 'physique', colleurId: 'p3' }, { matiereId: 'anglais', colleurId: null }] },
  { rang: 3, creneaux: [{ matiereId: 'maths', colleurId: 'p4' }, { matiereId: 'francais', colleurId: 'p2' }] }
];
const rangs = (f: { matiereId: string; colleurId: string }) => lignesFiltrees(LIGNES, f).map((l) => l.rang);

describe('filtrer le colloscope', () => {
  it('sans filtre, tout', () => expect(rangs({ matiereId: '', colleurId: '' })).toEqual([1, 2, 3]));
  it('par matière', () => expect(rangs({ matiereId: 'maths', colleurId: '' })).toEqual([1, 3]));
  it('par colleur', () => expect(rangs({ matiereId: '', colleurId: 'p2' })).toEqual([1, 3]));
  it('les deux à la fois, sur le même créneau', () => {
    expect(rangs({ matiereId: 'maths', colleurId: 'p4' })).toEqual([3]);
    // p2 colle le français : maths + p2 ne désigne aucun créneau.
    expect(rangs({ matiereId: 'maths', colleurId: 'p2' })).toEqual([]);
  });
  it('les créneaux sans colleur', () => {
    expect(rangs({ matiereId: '', colleurId: SANS_COLLEUR })).toEqual([2]);
    expect(repond({ matiereId: 'physique', colleurId: 'p3' }, { matiereId: '', colleurId: SANS_COLLEUR })).toBe(false);
  });
});
