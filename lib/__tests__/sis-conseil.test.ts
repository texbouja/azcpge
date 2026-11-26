import { describe, it, expect } from 'vitest';
import {
  filiereDuConseil,
  filiereDuNiveau,
  moyenneGenerale,
  vueParClasse,
  rangsDuConseil,
  type Poids
} from '@/lib/sis/conseil';

// Le conseil (chantier 0.04, lot 7). La moyenne générale est le chiffre le
// plus lourd du bulletin, et le bulletin est un document officiel.

const p = (matiereId: string, coefficient: number): Poids => ({
  matiereId,
  matiere: matiereId,
  coefficient
});

describe('c’est la liste de l’en-tête qui juge', () => {
  it('elle pondère par les coefficients du conseil', () => {
    const r = moyenneGenerale(
      [p('maths', 9), p('physique', 6)],
      [
        { matiereId: 'maths', moyenne: 12 },
        { matiereId: 'physique', moyenne: 16 }
      ]
    );

    // (12×9 + 16×6) / 15 = 204 / 15
    expect(r).toEqual({ ok: true, moyenne: 13.6, retenues: 2 });
  });

  // Elle en est absente parce que le conseil ne l'y a pas mise : c'est une
  // décision, pas un oubli du logiciel (règle 14).
  it('une matière notée hors de la liste n’entre ni au numérateur ni au dénominateur', () => {
    const r = moyenneGenerale(
      [p('maths', 1)],
      [
        { matiereId: 'maths', moyenne: 10 },
        { matiereId: 'anglais', moyenne: 20 }
      ]
    );

    expect(r).toEqual({ ok: true, moyenne: 10, retenues: 1 });
  });
});

describe('le refus bruyant, et pourquoi il nomme', () => {
  // La calculer sans elle donnerait un chiffre comparable à rien, et compter
  // zéro punirait sans borne.
  it('une matière de la liste que l’élève n’a pas notée refuse la moyenne', () => {
    const r = moyenneGenerale(
      [p('maths', 9), p('si', 4)],
      [{ matiereId: 'maths', moyenne: 12 }]
    );

    expect(r.ok).toBe(false);
    expect(r.ok === false && r.manquantes.map((m) => m.matiereId)).toEqual(['si']);
  });

  // Une case vide ne dirait pas laquelle manque : c'est le cas qui coûte
  // cher, parce qu'une matière de trop déclasse une classe entière.
  it('le refus les nomme toutes', () => {
    const r = moyenneGenerale(
      [p('maths', 9), p('si', 4), p('info', 3)],
      [{ matiereId: 'maths', moyenne: 12 }]
    );

    expect(r.ok === false && r.manquantes.map((m) => m.matiereId)).toEqual(['si', 'info']);
  });

  // `null` veut dire « rien de noté », pas zéro (règle 5).
  it('une moyenne nulle est une absence, pas un zéro', () => {
    const r = moyenneGenerale([p('maths', 9)], [{ matiereId: 'maths', moyenne: null }]);

    expect(r).toMatchObject({ ok: false, refus: 'matieres_manquantes' });
  });

  it('un zéro, lui, est une note et se calcule', () => {
    expect(moyenneGenerale([p('maths', 9)], [{ matiereId: 'maths', moyenne: 0 }])).toEqual({
      ok: true,
      moyenne: 0,
      retenues: 1
    });
  });

  // Rendre 0 ferait passer l'absence de barème pour un résultat.
  it('une liste vide ne juge rien', () => {
    expect(moyenneGenerale([], [{ matiereId: 'maths', moyenne: 12 }])).toMatchObject({
      ok: false
    });
  });
});

describe('la filière décide des grilles qu’on peut charger', () => {
  it('MPSI et MP sont les deux années d’une même filière', () => {
    expect(filiereDuNiveau('MPSI')).toBe('MP');
    expect(filiereDuNiveau('MP')).toBe('MP');
    expect(filiereDuNiveau('ECS1')).toBe('ECS');
    expect(filiereDuNiveau('ECS2')).toBe('ECS');
  });

  it('un niveau qu’aucune ne couvre ne se devine pas', () => {
    expect(filiereDuNiveau('PCSI')).toBeNull();
  });

  it('un conseil d’une seule filière la porte', () => {
    expect(filiereDuConseil(['MPSI', 'MPSI', 'MP'])).toBe('MP');
  });

  // En proposer une serait choisir à la place du centre.
  it('un conseil qui mêle deux filières n’en a aucune', () => {
    expect(filiereDuConseil(['MPSI', 'ECS1'])).toBeNull();
    expect(filiereDuConseil(['MPSI', 'PCSI'])).toBeNull();
    expect(filiereDuConseil([])).toBeNull();
  });
});

describe('le rang du bulletin porte sur les classes du conseil', () => {
  it('le meilleur est premier', () => {
    const r = rangsDuConseil([
      { personneId: 'a', moyenne: 12 },
      { personneId: 'b', moyenne: 15 },
      { personneId: 'c', moyenne: 9 }
    ]);

    expect([r.get('b'), r.get('a'), r.get('c')]).toEqual([1, 2, 3]);
  });

  it('les ex æquo partagent leur rang, et le suivant saute', () => {
    const r = rangsDuConseil([
      { personneId: 'a', moyenne: 15 },
      { personneId: 'b', moyenne: 12 },
      { personneId: 'c', moyenne: 12 },
      { personneId: 'd', moyenne: 9 }
    ]);

    expect([r.get('a'), r.get('b'), r.get('c'), r.get('d')]).toEqual([1, 2, 2, 4]);
  });

  it('qui n’a pas de moyenne n’a pas de rang', () => {
    const r = rangsDuConseil([
      { personneId: 'a', moyenne: 15 },
      { personneId: 'b', moyenne: null }
    ]);

    expect(r.has('b')).toBe(false);
    expect(r.size).toBe(1);
  });
});

describe('la matière dont l’élève est dispensé (0.04.12)', () => {
  it('sort de sa liste : ni au numérateur ni au dénominateur, et ce n’est pas un manque', () => {
    const r = moyenneGenerale(
      [p('maths', 9), p('physique', 6), p('cat', 2)],
      [
        { matiereId: 'maths', moyenne: 12 },
        { matiereId: 'physique', moyenne: 16 },
        { matiereId: 'cat', moyenne: null }
      ],
      new Set(['cat'])
    );
    expect(r).toEqual({ ok: true, moyenne: 13.6, retenues: 2 });
  });

  it('sans dispense, la même matière vide refuse toujours', () => {
    const r = moyenneGenerale(
      [p('maths', 9), p('cat', 2)],
      [
        { matiereId: 'maths', moyenne: 12 },
        { matiereId: 'cat', moyenne: null }
      ]
    );
    expect(r).toMatchObject({ ok: false, refus: 'matieres_manquantes' });
  });
});

describe('la vue par classe (0.04.13)', () => {
  const ligne = (personneId: string, classeId: string, maths: number | null, generale: number | null) => ({
    personneId,
    classeId,
    matieres: [{ matiereId: 'maths', moyenne: maths }],
    moyenneGenerale: generale
  });

  it('rangs et repères dans la classe, repère général du niveau ; sans moyenne, ni rang ni place', () => {
    const v = vueParClasse([ligne('a', 'mp1', 12, 11), ligne('b', 'mp1', 15, 14), ligne('c', 'mp1', 15, 9), ligne('d', 'mp2', 8, 10), ligne('e', 'mp2', null, null)]);
    expect(v.rangsDeClasse.get('b\u0000maths')).toBe(1);
    expect(v.rangsDeClasse.get('c\u0000maths')).toBe(1);
    expect(v.rangsDeClasse.get('a\u0000maths')).toBe(3);
    expect(v.rangsDeClasse.get('d\u0000maths')).toBe(1);
    expect(v.rangsDeClasse.has('e\u0000maths')).toBe(false);
    expect(v.reperesDeClasse.get('mp1\u0000maths')).toEqual({ moyenne: 14, min: 12, max: 15 });
    expect(v.reperesDeClasse.get('mp2\u0000maths')).toEqual({ moyenne: 8, min: 8, max: 8 });
    expect(v.rangsGenerauxDeClasse.get('b')).toBe(1);
    expect(v.rangsGenerauxDeClasse.get('c')).toBe(3);
    expect(v.reperesGenerauxDeClasse.get('mp1')).toEqual({ moyenne: 11.33, min: 9, max: 14 });
    expect(v.repereGeneralDuNiveau).toEqual({ moyenne: 11, min: 9, max: 14 });
  });
});
