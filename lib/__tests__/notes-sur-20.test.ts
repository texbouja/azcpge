import { describe, expect, it } from 'vitest';
import { nombreOuRien, notesSur20, rangsDeLEpreuve } from '@/lib/sis/calcul';

/** **L'échelle de la note sur 20** (0.13.6) : la fourchette entière, sinon le barème, sinon le refus. */
const copies = [
  { personneId: 'a', valeur: 10, absent: false },
  { personneId: 'b', valeur: 30, absent: false },
  { personneId: 'c', valeur: null, absent: true },
];

describe('notesSur20', () => {
  it('la fourchette entière : l’harmonisation', () => {
    const r = notesSur20(copies, { bareme: 40, min: 5, max: 15 });
    expect(r).toMatchObject({ ok: true, mode: 'harmonisation' });
    if (r.ok) expect(Object.fromEntries(r.notes)).toEqual({ a: 5, b: 15 });
  });
  it('une borne manque : la note ramenée au barème ; l’absent n’en a pas', () => {
    for (const echelle of [{ bareme: 40, min: 5, max: null }, { bareme: 40, min: null, max: null }]) {
      const r = notesSur20(copies, echelle);
      expect(r).toMatchObject({ ok: true, mode: 'bareme' });
      if (r.ok) expect(Object.fromEntries(r.notes)).toEqual({ a: 5, b: 15 });
    }
  });
  it('ni fourchette entière ni barème : refus nommé', () => {
    expect(notesSur20(copies, { bareme: null, min: 5, max: null })).toEqual({ ok: false, refus: 'echelle_manquante' });
  });
  it('un nombre saisi, virgule comprise', () => {
    expect([nombreOuRien('14,5'), nombreOuRien(''), nombreOuRien('abs'), nombreOuRien(null), nombreOuRien(3)]).toEqual([14.5, null, null, null, 3]);
  });

  it('une note fixée vaut telle quelle, et sort de l’échelle des autres (0.13.7)', () => {
    const quatre = [
      { personneId: 'a', valeur: 2, absent: false, sur20Fixee: 3 },
      { personneId: 'b', valeur: 10, absent: false },
      { personneId: 'c', valeur: 20, absent: false },
      { personneId: 'd', valeur: null, absent: true, sur20Fixee: 12 },
    ];
    // L'absent à la note fixée a une note décidée (0.13.8) : elle vaut aussi.
    const r = notesSur20(quatre, { bareme: 20, min: 6, max: 16 });
    expect(r.ok && Object.fromEntries(r.notes)).toEqual({ a: 3, b: 6, c: 16, d: 12 });
    const b = notesSur20(quatre, { bareme: 40, min: null, max: null });
    expect(b.ok && Object.fromEntries(b.notes)).toEqual({ a: 3, b: 5, c: 10, d: 12 });
    // Toutes fixées : rien à harmoniser, rien de faux.
    const seule = notesSur20([quatre[0]], { bareme: 20, min: 6, max: 16 });
    expect(seule.ok && Object.fromEntries(seule.notes)).toEqual({ a: 3 });
  });

  it('le rang suit la note sur 20 : une fixée peut changer l’ordre (0.13.7)', () => {
    const c = [
      { personneId: 'a', valeur: 12, absent: false, sur20Fixee: 4 },
      { personneId: 'b', valeur: 8, absent: false },
      { personneId: 'c', valeur: null, absent: true },
    ];
    expect(Object.fromEntries(rangsDeLEpreuve(c, notesSur20(c, { bareme: 20, min: null, max: null })))).toEqual({ b: 1, a: 2 });
  });
});
