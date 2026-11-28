import { describe, expect, it } from 'vitest';
import { nombreOuRien, notesSur20 } from '@/lib/sis/calcul';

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
});
