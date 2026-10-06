import { describe, expect, it } from 'vitest';
import { decouper, nomDeDepot, nomsInclus } from '@/lib/sis/inclusions';

// 0.22.9 : les inclusions d'un énoncé — un fichier du dépôt de la séance, à sa place.

const DEPOT = new Set(['figure.png', 'sujet.pdf']);

describe('le nom d’un fichier déposé', () => {
  it('nettoyé : ni chemin, ni ce qui fermerait le lien', () => {
    expect(nomDeDepot('../a/b [v2]#1.png', [])).toBe('..-a-b -v2--1.png');
    expect(nomDeDepot('   ', [])).toBe('fichier');
  });
  it('unique dans la séance', () => {
    expect(nomDeDepot('figure.png', ['figure.png'])).toBe('figure-2.png');
    expect(nomDeDepot('figure.png', ['figure.png', 'figure-2.png'])).toBe('figure-3.png');
    expect(nomDeDepot('notes', ['notes'])).toBe('notes-2');
  });
});

describe('l’énoncé, en pièces', () => {
  it('le texte seul reste une pièce', () => {
    expect(decouper('## Exercice\n\nSoit $f$.', DEPOT)).toEqual([{ texte: '## Exercice\n\nSoit $f$.' }]);
  });

  it('une inclusion coupe le texte à sa place', () => {
    expect(decouper('Intro.\n\n![[figure.png]]\n\nSuite.', DEPOT)).toEqual([
      { texte: 'Intro.\n\n' },
      { fichier: 'figure.png', page: null },
      { texte: '\n\nSuite.' }
    ]);
  });

  it('une page d’un PDF, et la syntaxe standard', () => {
    expect(decouper('![[sujet.pdf#2]]', DEPOT)).toEqual([{ fichier: 'sujet.pdf', page: 2 }]);
    expect(decouper('![Une figure](figure.png)', DEPOT)).toEqual([{ fichier: 'figure.png', page: null }]);
  });

  it('un nom hors du dépôt se voit, une image extérieure aussi — rien ne se charge', () => {
    expect(decouper('![[absente.png]]', DEPOT)).toEqual([{ introuvable: 'absente.png' }]);
    expect(decouper('![x](https://exemple.org/a.png)', DEPOT)).toEqual([{ introuvable: 'https://exemple.org/a.png' }]);
  });

  it('en milieu de phrase, l’inclusion devient un bloc', () => {
    expect(decouper('Voir ![[figure.png]] ci-contre.', DEPOT)).toEqual([{ texte: 'Voir ' }, { fichier: 'figure.png', page: null }, { texte: ' ci-contre.' }]);
  });

  it('un bloc de code se garde tel qu’écrit', () => {
    const md = '```\n![[figure.png]]\n```\n';
    expect(decouper(md, DEPOT)).toEqual([{ texte: md }]);
  });

  it('les noms inclus, une fois chacun', () => {
    expect(nomsInclus('![[figure.png]] ![[figure.png]] ![[sujet.pdf#3]] ![[absente.png]]', DEPOT)).toEqual(['figure.png', 'sujet.pdf']);
  });
});
