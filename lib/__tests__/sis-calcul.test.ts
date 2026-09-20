import { describe, it, expect } from 'vitest';
import {
  etendue,
  harmoniser,
  moyenne,
  pourAfficher,
  rangs,
  type Copie
} from '@/lib/sis/calcul';

// Le calcul du chantier 0.04. Il n'écrit rien — c'est la règle 3 : harmoniser
// une copie dépend des extrêmes de l'épreuve, donc corriger une copie déplace
// toute la classe, et un nombre écrit en base resterait celui d'avant.

const note = (personneId: string, valeur: number): Copie => ({ personneId, valeur, absent: false });
const absent = (personneId: string): Copie => ({ personneId, valeur: null, absent: true });

describe('l’étendue effective, et ce qui n’y entre pas', () => {
  it('elle se lit sur les copies composées', () => {
    expect(etendue([note('a', 4), note('b', 12), note('c', 8)])).toEqual({
      min: 4,
      max: 12,
      moyenne: 8,
      copies: 3
    });
  });

  // C'est tout l'objet de la règle 5 : une copie jamais rendue tirerait
  // l'échelle vers le bas et donnerait à la classe une note que personne n'a
  // méritée.
  it('un absent n’entre ni dans les extrêmes ni dans la moyenne', () => {
    expect(etendue([note('a', 10), note('b', 14), absent('c')])).toEqual({
      min: 10,
      max: 14,
      moyenne: 12,
      copies: 2
    });
  });

  it('sans copie composée, il n’y a pas d’étendue — et ce n’est pas zéro', () => {
    expect(etendue([absent('a'), absent('b')])).toBeNull();
    expect(etendue([])).toBeNull();
  });
});

describe('harmoniser porte l’étendue effective sur la fourchette voulue', () => {
  const cible = { min: 4, max: 18 };

  it('les extrêmes atteignent les bornes', () => {
    const r = harmoniser([note('a', 2), note('b', 16), note('c', 9)], cible);

    expect(r.ok).toBe(true);
    if (!r.ok) return;

    expect(r.notes.get('a')).toBe(4);
    expect(r.notes.get('b')).toBe(18);
  });

  it('le milieu se place proportionnellement', () => {
    const r = harmoniser([note('a', 0), note('b', 20), note('c', 10)], { min: 0, max: 20 });

    expect(r.ok && r.notes.get('c')).toBe(10);
  });

  // L'échelle vient des copies, pas du barème : s'appuyer sur lui donnerait
  // une étendue que les notes réelles ne remplissent pas.
  it('c’est l’étendue des copies qui fixe l’échelle, pas le barème', () => {
    // Trois copies sur 40, dont aucune n'approche 40.
    const r = harmoniser([note('a', 12), note('b', 20), note('c', 16)], cible);

    expect(r.ok && r.notes.get('a')).toBe(4);
    expect(r.ok && r.notes.get('b')).toBe(18);
    expect(r.ok && r.notes.get('c')).toBe(11);
  });

  it('un absent n’est pas harmonisé, et ne déplace personne', () => {
    const r = harmoniser([note('a', 2), note('b', 16), absent('c')], cible);

    expect(r.ok && r.notes.has('c')).toBe(false);
    expect(r.ok && r.notes.get('a')).toBe(4);
  });
});

describe('les refus de l’harmonisation se nomment', () => {
  it('sans copie composée, l’épreuve est vide', () => {
    expect(harmoniser([absent('a')], { min: 0, max: 20 })).toMatchObject({
      ok: false,
      refus: 'epreuve_vide'
    });
  });

  // On ne redresse pas un point : choisir pour lui une valeur dans la
  // fourchette inventerait un écart qui n'existe pas.
  it('toutes les copies à la même note, il n’y a pas d’étendue à porter', () => {
    const r = harmoniser([note('a', 12), note('b', 12)], { min: 0, max: 20 });

    expect(r).toMatchObject({ ok: false, refus: 'epreuve_sans_etendue' });
    // L'étendue constatée revient quand même : c'est ce qui explique le refus.
    expect(r.ok === false && r.source?.min).toBe(12);
  });

  it('une seule copie composée ne fait pas une étendue', () => {
    expect(harmoniser([note('a', 12), absent('b')], { min: 0, max: 20 })).toMatchObject({
      ok: false,
      refus: 'epreuve_sans_etendue'
    });
  });

  it('une fourchette vide ou inversée se refuse avant tout calcul', () => {
    expect(harmoniser([note('a', 2), note('b', 16)], { min: 18, max: 4 })).toMatchObject({
      ok: false,
      refus: 'cible_invalide'
    });
    expect(harmoniser([note('a', 2), note('b', 16)], { min: 10, max: 10 })).toMatchObject({
      ok: false,
      refus: 'cible_invalide'
    });
  });
});

describe('les rangs', () => {
  it('le meilleur est premier', () => {
    const r = rangs([note('a', 8), note('b', 15), note('c', 11)]);

    expect(r.get('b')).toBe(1);
    expect(r.get('c')).toBe(2);
    expect(r.get('a')).toBe(3);
  });

  // Les départager demanderait un critère que personne n'a donné.
  it('les ex æquo partagent leur rang, et le suivant saute', () => {
    const r = rangs([note('a', 15), note('b', 12), note('c', 12), note('d', 9)]);

    expect([r.get('a'), r.get('b'), r.get('c'), r.get('d')]).toEqual([1, 2, 2, 4]);
  });

  it('un absent n’a pas de rang', () => {
    const r = rangs([note('a', 15), absent('b')]);

    expect(r.has('b')).toBe(false);
    expect(r.size).toBe(1);
  });

  // L'harmonisation est croissante : elle ne change pas l'ordre. C'est ce qui
  // permet de compter les rangs sans passer par l'échelle.
  it('ils sont les mêmes avant et après harmonisation', () => {
    const copies = [note('a', 3), note('b', 17), note('c', 11), note('d', 11)];
    const bruts = rangs(copies);
    const h = harmoniser(copies, { min: 5, max: 19 });

    expect(h.ok).toBe(true);
    if (!h.ok) return;

    const apres = rangs(
      copies.map((c) => ({ ...c, valeur: h.notes.get(c.personneId) ?? null }))
    );

    expect([...apres]).toEqual([...bruts]);
  });
});

describe('la moyenne d’une matière', () => {
  it('elle pondère par les coefficients', () => {
    expect(moyenne([{ note: 12, coefficient: 1 }, { note: 16, coefficient: 3 }])).toBe(15);
  });

  // Un élève sans aucune note dans une matière n'a pas zéro de moyenne : il
  // n'en a pas. Rendre 0 le ferait compter comme un échec.
  it('sans rien à moyenner, il n’y a pas de moyenne — et ce n’est pas zéro', () => {
    expect(moyenne([])).toBeNull();
  });

  // Une absence sort du numérateur **et** du dénominateur : elle n'est pas
  // dans la liste, donc son coefficient ne pèse nulle part.
  it('une absence ne pèse pas dans le dénominateur', () => {
    // Deux DS coefficient 2, un seul composé : la moyenne est celle du composé.
    expect(moyenne([{ note: 14, coefficient: 2 }])).toBe(14);
  });

  it('un coefficient fractionnaire pèse ce qu’il dit', () => {
    expect(moyenne([{ note: 10, coefficient: 0.5 }, { note: 20, coefficient: 1.5 }])).toBe(17.5);
  });
});

describe('l’arrondi ne sert qu’à montrer', () => {
  it('il coupe à deux décimales', () => {
    expect(pourAfficher(13.456)).toBe(13.46);
    expect(pourAfficher(12)).toBe(12);
  });

  // Arrondir avant de moyenner ferait dériver le résultat ; c'est pour cela
  // que rien n'arrondit avant la fin. Le cas doit être **asymétrique** : deux
  // arrondis qui se compensent donneraient la même moyenne par hasard, et
  // l'épreuve ne prouverait rien.
  it('moyenner des arrondis ne donne pas la même chose que moyenner', () => {
    const exactes = [{ note: 40 / 3, coefficient: 1 }, { note: 50 / 3, coefficient: 2 }];
    const arrondies = exactes.map((p) => ({ ...p, note: pourAfficher(p.note) }));

    // Sans arrondir le résultat : arrondir des deux côtés masquerait
    // justement l'écart qu'on veut montrer.
    expect(moyenne(exactes)).not.toBe(moyenne(arrondies));
  });
});
