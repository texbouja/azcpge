import { describe, it, expect } from 'vitest';
import { chaineTypst, valeurTypst, ValeurIncomposable } from '@/lib/sis/typst-valeur';

// L'écriture d'une valeur en littéral Typst (chantier 0.04, lot 9).
//
// Pourquoi un littéral plutôt que du JSON : Typst sait décoder du JSON, mais
// il faudrait l'écrire dans une chaîne Typst, donc l'échapper deux fois — et
// les deux syntaxes divergent là où ça compte. JSON écrit `\uXXXX`, Typst
// veut `\u{XXXX}`.

describe('une chaîne Typst', () => {
  it('le texte ordinaire passe tel quel', () => {
    expect(chaineTypst('Travail sérieux.')).toBe('"Travail sérieux."');
  });

  // Les échapper alourdirait la source sans rien protéger : Typst lit l'UTF-8.
  it('les accents et la typographie française ne s’échappent pas', () => {
    expect(chaineTypst('àéîôù « ÿ » — €')).toBe('"àéîôù « ÿ » — €"');
  });

  it('la barre oblique et le guillemet s’échappent', () => {
    expect(chaineTypst('Aya "la" ABY \\ MP2')).toBe('"Aya \\"la\\" ABY \\\\ MP2"');
  });

  it('un retour à la ligne devient \\n', () => {
    expect(chaineTypst('Ligne 1\nLigne 2')).toBe('"Ligne 1\\nLigne 2"');
  });

  // C'est l'écart précis qui interdit de passer par du JSON : une appréciation
  // contenant un caractère de contrôle produirait une source que Typst refuse.
  it('un caractère de contrôle prend la forme Typst, pas la forme JSON', () => {
    expect(chaineTypst('a\u0001b')).toBe('"a\\u{1}b"');
    expect(chaineTypst('a\u007fb')).toBe('"a\\u{7f}b"');
    expect(chaineTypst('a\u0001b')).not.toContain('\\u0001');
  });
});

describe('une valeur quelconque', () => {
  // Une moyenne absente n'est pas une moyenne nulle (règle 5) : le gabarit
  // doit pouvoir faire la différence.
  it('ce qui n’existe pas s’écrit `none`, jamais zéro', () => {
    expect(valeurTypst(null)).toBe('none');
    expect(valeurTypst(undefined)).toBe('none');
    expect(valeurTypst(0)).toBe('0');
    expect(valeurTypst('')).toBe('""');
  });

  it('les nombres et les booléens s’écrivent nus', () => {
    expect(valeurTypst(13.67)).toBe('13.67');
    expect(valeurTypst(-4)).toBe('-4');
    expect(valeurTypst(true)).toBe('true');
    expect(valeurTypst(false)).toBe('false');
  });

  // En produire un donnerait une source que le compilateur refuse, loin de
  // l'endroit où le défaut est né.
  it('un nombre non fini se refuse ici, pas à la composition', () => {
    expect(() => valeurTypst(NaN)).toThrow(ValeurIncomposable);
    expect(() => valeurTypst(Infinity)).toThrow(ValeurIncomposable);
  });

  // Sans la virgule finale, `(x)` est une parenthèse et non un tableau.
  it('un tableau d’un seul élément garde sa virgule', () => {
    expect(valeurTypst([1])).toBe('(1,)');
    expect(valeurTypst([1, 2])).toBe('(1, 2)');
    expect(valeurTypst([])).toBe('()');
  });

  // `()` serait un tableau vide : un dictionnaire vide s'écrit autrement.
  it('un dictionnaire vide s’écrit `(:)`', () => {
    expect(valeurTypst({})).toBe('(:)');
  });

  it('un dictionnaire nomme ses clés', () => {
    expect(valeurTypst({ eleve: 'Aya ABY', moyenne: 13.67, rang: null })).toBe(
      '(eleve: "Aya ABY", moyenne: 13.67, rang: none)'
    );
  });

  // Un identifiant Typst ne commence pas par un chiffre ; la chaîne, si.
  it('une clé qui n’a pas la forme d’un identifiant devient une chaîne', () => {
    expect(valeurTypst({ '1': 'x' })).toBe('("1": "x")');
    expect(valeurTypst({ 'a b': 'x' })).toBe('("a b": "x")');
    expect(valeurTypst({ 'a-b': 'x' })).toBe('(a-b: "x")');
  });

  it('elle s’imbrique', () => {
    expect(valeurTypst({ eleves: [{ nom: 'A', notes: [1, 2] }] })).toBe(
      '(eleves: ((nom: "A", notes: (1, 2)),))'
    );
  });
});
