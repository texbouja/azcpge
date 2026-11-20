import { describe, expect, it } from 'vitest';
import { sansLesSolutions, texteServi } from '@/lib/lms/solutions';

describe('sansLesSolutions', () => {
  it('retire un encadré solution, plié ou non, et garde le reste', () => {
    const md = ['## Exercice 1', '', 'Montrer que $x>0$.', '', '> [!solution]- Corrigé', '> On a $x^2>0$.', '>', '> $$x = 1$$', '', '## Exercice 2', '', 'Calculer.'].join('\n');
    expect(sansLesSolutions(md)).toBe(['## Exercice 1', '', 'Montrer que $x>0$.', '', '', '## Exercice 2', '', 'Calculer.'].join('\n'));
  });

  it('ignore la casse et le +', () => {
    expect(sansLesSolutions('a\n\n> [!Solution]+\n> secret\n\nb')).toBe('a\n\n\nb');
  });

  it('retire une solution imbriquée dans un autre encadré, et lui seul', () => {
    const md = ['> [!exercice] Un', '> Énoncé.', '>', '> > [!solution]', '> > secret', '>', '> Suite de l’énoncé.'].join('\n');
    expect(sansLesSolutions(md)).toBe(['> [!exercice] Un', '> Énoncé.', '>', '>', '> Suite de l’énoncé.'].join('\n'));
  });

  it('emporte une ligne paresseuse collée à la solution', () => {
    expect(sansLesSolutions('> [!solution]\n> début\nsuite secrète\n\nAprès.')).toBe('\nAprès.');
  });

  it('s’arrête sur un bloc qui suit sans ligne vide', () => {
    expect(sansLesSolutions('> [!solution]\n> secret\n## Exercice 2')).toBe('## Exercice 2');
    expect(sansLesSolutions('> [!solution]\n> secret\n1. Question')).toBe('1. Question');
  });

  it('laisse un encadré montré dans un bloc de code', () => {
    const md = '```md\n> [!solution]\n> exemple\n```\n\n> [!solution]\n> vrai secret';
    expect(sansLesSolutions(md)).toBe('```md\n> [!solution]\n> exemple\n```\n');
  });

  it('ne touche ni aux autres encadrés ni à un texte sans solution', () => {
    const md = '> [!remarque]\n> visible\n\n> [!solutions]\n> pas un type solution';
    expect(sansLesSolutions(md)).toBe(md);
  });

  it('texteServi : entier quand les solutions se montrent', () => {
    expect(texteServi('> [!solution]\n> x', true)).toBe('> [!solution]\n> x');
    expect(texteServi('> [!solution]\n> x', false)).toBe('');
  });
});
