import { describe, expect, it } from 'vitest';
import { notesSur20, rangsDeLEpreuve, type Copie } from '@/lib/sis/calcul';
import { verifierLesNotes, cartesDeLaBase, type ContexteNotes } from '@/lib/import/notes';

describe('la note décidée (0.13.8)', () => {
  const copies: Copie[] = [
    { personneId: 'a', valeur: 8, absent: false },
    { personneId: 'b', valeur: 16, absent: false },
    { personneId: 'abs', valeur: null, absent: true, sur20Fixee: 12 },
    { personneId: 'disp', valeur: null, absent: false, sur20Fixee: 15 }
  ];

  it('vaut pour l’absent et le dispensé, sans toucher l’échelle des autres', () => {
    const h = notesSur20(copies, { bareme: 20, min: 6, max: 18 });
    expect(h.ok && [...h.notes]).toEqual([['a', 6], ['b', 18], ['abs', 12], ['disp', 15]]);
  });

  it('leur donne un rang', () => {
    const h = notesSur20(copies, { bareme: 20, min: 6, max: 18 });
    expect([...rangsDeLEpreuve(copies, h)].sort()).toEqual([['a', 4], ['abs', 3], ['b', 1], ['disp', 2]]);
  });
});

describe('la carte d’une note décidée', () => {
  const ctx = (decide: boolean): ContexteNotes => ({
    eleves: [
      { personneId: 'abs', code: '1', nom: 'A', prenom: 'a', classe: 'MP' },
      { personneId: 'disp', code: '2', nom: 'D', prenom: 'd', classe: 'MP', dispense: true }
    ],
    enBase: new Map([['abs', { valeur: null, absent: true, correcteurId: null, sur20Fixee: null }]]),
    correcteurs: [],
    decide
  });

  it('la direction la pose sur un absent et sur un dispensé', () => {
    const c = ctx(true);
    const cartes = cartesDeLaBase(c).map((x) => ({ ...x, valeurs: { ...x.valeurs, sur20: '11' } }));
    const v = verifierLesNotes(cartes, c, 20);
    expect(v.map((x) => x.ecriture)).toEqual([
      { valeur: null, absent: true, correcteurId: null, sur20Fixee: '11' },
      { valeur: null, absent: false, correcteurId: null, sur20Fixee: '11' }
    ]);
  });

  it('un autre ne la pose pas', () => {
    const c = ctx(false);
    const cartes = cartesDeLaBase(c).map((x) => ({ ...x, valeurs: { ...x.valeurs, sur20: '11' } }));
    expect(verifierLesNotes(cartes, c, 20).map((x) => x.nature)).toEqual(['inchangee', 'inchangee']);
  });

  it('un autre ne l’efface pas', () => {
    const c = ctx(false);
    c.enBase.set('abs', { valeur: null, absent: true, correcteurId: null, sur20Fixee: '12' });
    const cartes = cartesDeLaBase(c).map((x) => ({ ...x, valeurs: { ...x.valeurs, sur20: '' } }));
    expect(verifierLesNotes(cartes, c, 20)[0].nature).toBe('inchangee');
  });

  it('un dispensé n’a pas de note brute', () => {
    const c = ctx(true);
    const cartes = cartesDeLaBase(c).map((x) => ({ ...x, valeurs: { ...x.valeurs, note: '14' } }));
    expect(verifierLesNotes(cartes, c, 20)[1].erreurs).toEqual({ note: 'eleve_dispense' });
  });

  it('vidée, celle d’un dispensé efface sa ligne', () => {
    const c = ctx(true);
    c.enBase.set('disp', { valeur: null, absent: false, correcteurId: null, sur20Fixee: '15' });
    const cartes = cartesDeLaBase(c).map((x) => ({ ...x, valeurs: { ...x.valeurs, sur20: '' } }));
    expect(verifierLesNotes(cartes, c, 20)[1]).toMatchObject({ nature: 'maj', ecriture: null, efface: true });
  });
});
