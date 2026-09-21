import { describe, it, expect } from 'vitest';
import { examinerLAppreciation, LONGUEUR_MAXIMALE } from '@/lib/sis/appreciation';

// L'appréciation (chantier 0.04, lot 5, règle 24). Le professeur perd la
// plume sur les notes et la garde sur le commentaire.

describe('ce qu’on fait d’un texte reçu', () => {
  it('un texte ordinaire se pose, débarrassé de ses blancs de bord', () => {
    expect(examinerLAppreciation('  Travail sérieux.  ')).toEqual({
      ok: true,
      action: 'poser',
      texte: 'Travail sérieux.'
    });
  });

  // Une ligne vide dirait « le professeur n'a rien à dire », ce qui est une
  // appréciation. L'absence de ligne dit « il n'a pas encore écrit », ce qui
  // est un état (règle 9).
  it('un champ vidé retire la ligne, il n’écrit pas une chaîne vide', () => {
    expect(examinerLAppreciation('')).toEqual({ ok: true, action: 'retirer' });
    expect(examinerLAppreciation('   ')).toEqual({ ok: true, action: 'retirer' });
    expect(examinerLAppreciation('\n\t ')).toEqual({ ok: true, action: 'retirer' });
  });

  it('ce qui n’est pas un texte se traite comme un champ vidé', () => {
    for (const rien of [null, undefined, 42, {}, []]) {
      expect(examinerLAppreciation(rien)).toEqual({ ok: true, action: 'retirer' });
    }
  });
});

describe('la borne, et pourquoi elle se nomme', () => {
  // Une appréciation est une colonne d'un document paginé : au-delà, elle ne
  // tient plus dans sa case, et le découvrir à l'impression du trimestre
  // serait le découvrir trop tard.
  it('à la limite exacte, elle passe', () => {
    expect(examinerLAppreciation('a'.repeat(LONGUEUR_MAXIMALE))).toMatchObject({
      ok: true,
      action: 'poser'
    });
  });

  it('un caractère de plus se refuse, et le refus dit de combien', () => {
    const trop = 'a'.repeat(LONGUEUR_MAXIMALE + 1);

    expect(examinerLAppreciation(trop)).toEqual({
      ok: false,
      refus: 'texte_trop_long',
      longueur: LONGUEUR_MAXIMALE + 1
    });
  });

  // Ce sont les blancs de bord qui sont coupés, pas le texte : un commentaire
  // qui tient une fois débarrassé de ses espaces n'a pas à être refusé.
  it('les blancs de bord ne comptent pas dans la longueur', () => {
    expect(examinerLAppreciation(`  ${'a'.repeat(LONGUEUR_MAXIMALE)}  `)).toMatchObject({
      ok: true,
      action: 'poser'
    });
  });
});
