import { describe, expect, it } from 'vitest';
import { imagesIncluses, liensDeBanque, lirePlanches, nomDeBanque, remplacerLesLiens, renommerLesImages } from '@/lib/sis/banque';
import { decouper } from '@/lib/sis/inclusions';

const SERIES = [
  '# Séries entières',
  '',
  '## Planche 1',
  '',
  'Rayon de $\\sum n^2 z^n$.',
  '',
  '## Planche 2',
  'Calculer $\\sum \\frac{z^n}{n!}$.',
  '![[cercle.png]]',
  '### Indication',
  'Penser à $e^z$.',
  '',
  '## Corrigés',
  'Rien ici.',
  '```',
  '## Planche 9',
  '```'
].join('\n');

describe('lirePlanches', () => {
  it('une planche va de son titre au titre suivant de même niveau ; le titre ne se copie pas', () => {
    const { planches, doublons } = lirePlanches(SERIES);
    expect(planches.map((p) => p.numero)).toEqual([1, 2]);
    expect(planches[0].texte).toBe('Rayon de $\\sum n^2 z^n$.');
    expect(planches[1].texte).toBe('Calculer $\\sum \\frac{z^n}{n!}$.\n![[cercle.png]]\n### Indication\nPenser à $e^z$.');
    expect(doublons).toEqual([]);
  });

  it('un numéro pris deux fois se signale', () => {
    expect(lirePlanches('## Planche 1\na\n## Planche 1\nb').doublons).toEqual([1]);
  });
});

describe('nomDeBanque', () => {
  it('le nom est celui du .md sans l’extension', () => {
    expect(nomDeBanque('Séries  entières.MD')).toBe('Séries entières');
    expect(nomDeBanque('.md')).toBeNull();
  });
});

describe('remplacerLesLiens', () => {
  const texte = 'Exercice :\n![[Séries entières#Planche 2]]\n\n```\n![[Séries entières#Planche 2]]\n```';

  it('trouve les liens hors du code', () => {
    expect(liensDeBanque(texte)).toEqual([{ brut: '![[Séries entières#Planche 2]]', nom: 'Séries entières', numero: 2 }]);
  });

  it('copie le texte, précédé de sa source ; le code reste tel quel ; un lien sans copie reste', () => {
    const copie = remplacerLesLiens(texte, new Map([['Séries entières#Planche 2', 'Calculer.']]));
    expect(copie).toBe('Exercice :\n<!-- banque: Séries entières#Planche 2 -->\nCalculer.\n\n```\n![[Séries entières#Planche 2]]\n```');
    expect(remplacerLesLiens(texte, new Map())).toBe(texte);
  });

  it('un lien resté se lit introuvable', () => {
    expect(decouper('![[Séries entières#Planche 2]]', new Set())).toEqual([{ introuvable: 'Séries entières#Planche 2' }]);
  });
});

describe('les images de la planche copiée', () => {
  it('se trouvent, et se renomment avec le texte', () => {
    const t = '![[cercle.png]] et ![[sujet.pdf#2]] et ![Le cercle](cercle.png)';
    expect(imagesIncluses(t, new Set(['cercle.png', 'sujet.pdf', 'autre.png']))).toEqual(['cercle.png', 'sujet.pdf']);
    expect(renommerLesImages(t, new Map([['cercle.png', 'cercle-2.png'], ['sujet.pdf', 'sujet-2.pdf']]))).toBe(
      '![[cercle-2.png]] et ![[sujet-2.pdf#2]] et ![Le cercle](cercle-2.png)'
    );
  });
});

describe('sansSources', () => {
  it('retire la source, garde le texte', async () => {
    const { sansSources } = await import('@/lib/sis/banque');
    expect(sansSources('A\n<!-- banque: S#Planche 2 -->\nCalculer.')).toBe('A\n\nCalculer.');
  });
});
