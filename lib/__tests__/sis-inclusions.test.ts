import { describe, expect, it } from 'vitest';
import { decouper, nomDeDepot, nomsInclus, pagesCitees } from '@/lib/sis/inclusions';
import { tiptapEnMarkdown } from '@/lib/sis/tiptap-markdown';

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

describe('l’inclusion du texte riche', () => {
  it('s’écrit ![[nom]] en bloc, et se découpe comme en Markdown', () => {
    const md = tiptapEnMarkdown({
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'Soit la figure :' }] },
        { type: 'inclusion', attrs: { nom: 'figure.png' } },
        { type: 'inclusion', attrs: { nom: 'sujet.pdf', page: 2 } }
      ]
    });
    expect(md).toContain('![[figure.png]]');
    expect(md).toContain('![[sujet.pdf#2]]');
    expect(decouper(md, DEPOT).filter((p) => 'fichier' in p)).toEqual([{ fichier: 'figure.png', page: null }, { fichier: 'sujet.pdf', page: 2 }]);
  });
});

// 0.22.13 : l'élève ne reçoit que les pages que sa planche cite.
describe('les pages citées', () => {
  it('dans l’ordre, sans doublon ; le fichier entier dès une inclusion sans page', () => {
    expect(pagesCitees('![[sujet.pdf#3]] et ![[sujet.pdf#1]] puis ![[sujet.pdf#3]]', DEPOT)).toEqual(new Map([['sujet.pdf', [3, 1]]]));
    expect(pagesCitees('![[sujet.pdf#3]]\n![[sujet.pdf]]\n![[sujet.pdf#2]]', DEPOT)).toEqual(new Map([['sujet.pdf', null]]));
    expect(pagesCitees('![[figure.png]] ![[absente.pdf#2]]', DEPOT)).toEqual(new Map([['figure.png', null]]));
  });
});

// 6 nov. 2026 : une inclusion en commentaire n'est pas de l'énoncé.
describe('les inclusions en commentaire', () => {
  it('ne comptent pas', () => {
    expect(nomsInclus('<!-- ![[sujet.pdf#2]] -->\n![[figure.png]]', DEPOT)).toEqual(['figure.png']);
    expect(pagesCitees('<!--\n![[sujet.pdf]]\n-->', DEPOT).size).toBe(0);
  });
});
