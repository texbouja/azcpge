import { describe, it, expect } from 'vitest';
import {
  moyennesDeLaGrille,
  trousDeLaGrille,
  type DevoirDeGrille,
  type EleveDeGrille
} from '@/lib/sis/moyennes';

// La dernière colonne de la grille des moyennes (chantier 0.04, lot 4.1).
// Elle est pure parce que **deux appelants doivent trouver le même nombre** :
// l'écran l'affiche, et le gel l'écrit au bulletin (règle 28).

const ds = (id: string, trimestre: number, coefficient = '1.00'): DevoirDeGrille => ({
  id,
  libelle: `DS ${id}`,
  jour: '2026-10-10',
  trimestre,
  coefficient,
  sansEchelle: false
});

const eleve = (personneId: string, notes: Record<string, number | null>): EleveDeGrille => ({
  personneId,
  eleve: personneId.toUpperCase(),
  notes
});

const surLeDevoir = (d: DevoirDeGrille) => Number(d.coefficient);

describe('la moyenne d’une grille', () => {
  it('elle pondère par le coefficient de chaque devoir', () => {
    const grille = {
      devoirs: [ds('a', 1), ds('b', 1, '2.00')],
      eleves: [eleve('x', { a: 12, b: 18 })]
    };

    expect(moyennesDeLaGrille(grille, surLeDevoir).get('x')).toEqual({ valeur: 16, devoirs: 2 });
  });

  // Elle ne vaut pas zéro : un élève sans copie dans une matière n'a pas zéro
  // de moyenne, il n'en a pas. Rendre 0 le ferait compter comme un échec.
  it('sans aucune note, il n’y a pas de moyenne', () => {
    const grille = {
      devoirs: [ds('a', 1)],
      eleves: [eleve('x', { a: null })]
    };

    expect(moyennesDeLaGrille(grille, surLeDevoir).get('x')).toBeNull();
  });

  // Règle 5 : une absence sort du numérateur **et** du dénominateur. Le
  // coefficient du DS manqué ne pèse donc nulle part.
  it('un devoir sans note ne pèse pas dans le dénominateur', () => {
    const grille = {
      devoirs: [ds('a', 1), ds('b', 1, '3.00')],
      eleves: [eleve('x', { a: 14, b: null })]
    };

    expect(moyennesDeLaGrille(grille, surLeDevoir).get('x')).toEqual({ valeur: 14, devoirs: 1 });
  });

  // Sans ce compte, une moyenne portant sur un seul DS ressemble à une
  // moyenne de trimestre, et rien ne le dirait.
  it('elle dit sur combien de devoirs elle porte', () => {
    const grille = {
      devoirs: [ds('a', 1), ds('b', 1), ds('c', 1)],
      eleves: [eleve('x', { a: 10, b: 12, c: null })]
    };

    expect(moyennesDeLaGrille(grille, surLeDevoir).get('x')?.devoirs).toBe(2);
  });

  it('elle s’arrondit à deux décimales, et pas avant', () => {
    const grille = {
      devoirs: [ds('a', 1), ds('b', 1, '2.00')],
      eleves: [eleve('x', { a: 5, b: 18 })]
    };

    // (5 + 36) / 3 = 13,666…
    expect(moyennesDeLaGrille(grille, surLeDevoir).get('x')?.valeur).toBe(13.67);
  });
});

describe('elle pèse ce qui s’affiche', () => {
  // Les notes arrivent déjà arrondies à deux décimales : c'est ce que la
  // grille montre. Moyenner autre chose donnerait un nombre que personne ne
  // peut refaire à la main depuis l'écran qu'il a sous les yeux — et pour un
  // chiffre que le conseil relit, reproductible vaut mieux qu'exact à la
  // troisième décimale.
  it('deux décimales à l’entrée, et le résultat s’en déduit', () => {
    const grille = {
      devoirs: [ds('a', 1), ds('b', 1, '2.00')],
      eleves: [eleve('x', { a: 5, b: 13.64 })]
    };

    // (5 + 27,28) / 3 = 10,76 — exactement ce qu'on lit dans les deux
    // colonnes précédentes.
    expect(moyennesDeLaGrille(grille, surLeDevoir).get('x')?.valeur).toBe(10.76);

    // Avec la précision cachée (13,6363…), on obtiendrait 10,7576 → 10,76 ici
    // aussi, mais rien ne le garantit en général : c'est pourquoi le choix se
    // fixe plutôt que de se laisser au hasard des chiffres.
    const cachee = {
      devoirs: grille.devoirs,
      eleves: [eleve('x', { a: 5, b: 2 + (24 - 8) * (16 / 22) })]
    };

    expect(moyennesDeLaGrille(cachee, surLeDevoir).get('x')?.valeur).toBe(10.76);
  });
});

describe('le coefficient vient de l’appelant', () => {
  // L'écran pèse avec ce qui est **appliqué** à l'écran, le gel avec ce qui
  // est **en base**. Les deux passent par ce calcul-ci.
  it('une grille de coefficients différente donne une autre moyenne', () => {
    const grille = {
      devoirs: [ds('a', 1), ds('b', 1)],
      eleves: [eleve('x', { a: 6, b: 18 })]
    };

    const tapes: Record<string, string> = { a: '1', b: '3' };

    expect(moyennesDeLaGrille(grille, surLeDevoir).get('x')?.valeur).toBe(12);
    expect(moyennesDeLaGrille(grille, (d) => Number(tapes[d.id])).get('x')?.valeur).toBe(15);
  });

  // Pendant qu'on tape « 1. », le coefficient n'est pas un nombre. Le laisser
  // entrer donnerait NaN à toute la colonne.
  it('un coefficient à demi tapé ne pèse pas', () => {
    const grille = {
      devoirs: [ds('a', 1), ds('b', 1)],
      eleves: [eleve('x', { a: 6, b: 18 })]
    };

    const tapes: Record<string, string> = { a: '1', b: '' };

    expect(moyennesDeLaGrille(grille, (d) => Number(tapes[d.id])).get('x')).toEqual({
      valeur: 6,
      devoirs: 1
    });
  });

  it('un coefficient nul retire le devoir plutôt que de l’annuler', () => {
    const grille = {
      devoirs: [ds('a', 1), ds('b', 1, '0')],
      eleves: [eleve('x', { a: 14, b: 2 })]
    };

    expect(moyennesDeLaGrille(grille, surLeDevoir).get('x')).toEqual({ valeur: 14, devoirs: 1 });
  });
});

describe('le trimestre restreint ce qui entre', () => {
  const grille = {
    devoirs: [ds('a', 1), ds('b', 2)],
    eleves: [eleve('x', { a: 8, b: 16 })]
  };

  it('sans trimestre, la moyenne porte sur toute l’année', () => {
    expect(moyennesDeLaGrille(grille, surLeDevoir).get('x')?.valeur).toBe(12);
  });

  it('avec un trimestre, elle ne porte que sur lui', () => {
    expect(moyennesDeLaGrille(grille, surLeDevoir, 1).get('x')?.valeur).toBe(8);
    expect(moyennesDeLaGrille(grille, surLeDevoir, 2).get('x')?.valeur).toBe(16);
  });

  // C'est ce qui fait qu'un gel de trimestre n'écrit rien pour qui n'a rien
  // composé ce trimestre-là.
  it('un trimestre sans devoir composé ne donne pas de moyenne', () => {
    expect(moyennesDeLaGrille(grille, surLeDevoir, 3).get('x')).toBeNull();
  });
});

describe('une grille trouée ne se gèle pas', () => {
  // Règle 30. Un trou, ce n'est pas une absence : l'absence se déclare et
  // c'est une réponse ; le vide est l'aveu qu'on n'a pas fini de saisir.
  // Geler dessus ferait peser sur l'élève un devoir qu'on a seulement oublié.
  it('une case sans note ni absence est un trou, et il se nomme', () => {
    const trous = trousDeLaGrille({
      devoirs: [ds('a', 1), ds('b', 1)],
      eleves: [eleve('x', { a: 12, b: null })]
    });

    expect(trous).toHaveLength(1);
    expect(trous[0]).toMatchObject({ personneId: 'x', eleve: 'X', devoirId: 'b', devoir: 'DS b' });
  });

  it('une absence déclarée n’est pas un trou', () => {
    const trous = trousDeLaGrille({
      devoirs: [ds('a', 1), ds('b', 1)],
      eleves: [{ ...eleve('x', { a: 12, b: null }), absents: ['b'] }]
    });

    expect(trous).toEqual([]);
  });

  // Rien n'y est sur 20, donc l'épreuve n'entre dans aucune moyenne : elle ne
  // peut manquer à personne.
  it('un devoir sans fourchette ne troue rien', () => {
    const sansEchelle: DevoirDeGrille = { ...ds('b', 1), sansEchelle: true };

    expect(
      trousDeLaGrille({
        devoirs: [ds('a', 1), sansEchelle],
        eleves: [eleve('x', { a: 12, b: null })]
      })
    ).toEqual([]);
  });

  // C'est ce qui permet de geler le T1 pendant que le T2 se saisit encore.
  it('le trimestre borne l’exigence', () => {
    const grille = {
      devoirs: [ds('a', 1), ds('b', 2)],
      eleves: [eleve('x', { a: 12, b: null })]
    };

    expect(trousDeLaGrille(grille, 1)).toEqual([]);
    expect(trousDeLaGrille(grille, 2)).toHaveLength(1);
  });

  it('une grille pleine n’a pas de trou', () => {
    expect(
      trousDeLaGrille({
        devoirs: [ds('a', 1), ds('b', 1)],
        eleves: [eleve('x', { a: 12, b: 8 }), { ...eleve('y', { a: 5, b: null }), absents: ['b'] }]
      })
    ).toEqual([]);
  });

  it('elle les rapporte tous, élève par élève et devoir par devoir', () => {
    const trous = trousDeLaGrille({
      devoirs: [ds('a', 1), ds('b', 1)],
      eleves: [eleve('x', { a: null, b: null }), eleve('y', { a: 10, b: null })]
    });

    expect(trous.map((t) => `${t.personneId}/${t.devoirId}`)).toEqual(['x/a', 'x/b', 'y/b']);
  });
});
