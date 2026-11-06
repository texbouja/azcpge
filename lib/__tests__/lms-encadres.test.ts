import { describe, expect, it } from 'vitest';
import { ENCADRES_INTEGRES, aGarder, encadresPourTypst, feuilleDesEncadres, lesTypes } from '@/lib/lms/encadres';

describe('lesTypes', () => {
  it('rien de gardé : les types intégrés, démonstration, solution et témoignage pliés', () => {
    const t = lesTypes(null);
    expect(t.map((x) => x.nom)).toEqual(ENCADRES_INTEGRES.map((x) => x.nom));
    expect(t.filter((x) => x.plie).map((x) => x.nom)).toEqual(['proof', 'solution', 'temoignage']);
  });

  it('un intégré se règle ; un type du centre s’ajoute ; l’illisible et le doublon s’écartent', () => {
    const t = lesTypes([
      { nom: 'theorem', libelle: 'Thm', numerotation: 'aucune', couleur: 'info' },
      { nom: 'rappel', libelle: 'Rappel', numerotation: 'theoremes', couleur: 'tip', plie: true },
      { nom: 'Rappel!', libelle: 'x' },
      { nom: 'note', libelle: 'Note' },
      { nom: 'rappel', libelle: 'Doublon' }
    ]);
    expect(t.find((x) => x.nom === 'theorem')).toMatchObject({ libelle: 'Thm', numerotation: 'aucune', integre: true });
    expect(t.filter((x) => !x.integre)).toEqual([{ nom: 'rappel', libelle: 'Rappel', numerotation: 'theoremes', couleur: 'tip', plie: true, integre: false }]);
    expect(aGarder(t).some((x) => 'integre' in x)).toBe(false);
  });
});

describe('feuilleDesEncadres', () => {
  it('une couleur par type, le numéro posé au rendu, le style à part des pliés', () => {
    const css = feuilleDesEncadres(lesTypes(null));
    expect(css).toContain('.md-rendu .callout-type-label[data-numero]::after { content: " " attr(data-numero); }');
    expect(css).toContain('.md-rendu .callout[data-callout="proof"] { border-left-style: dashed; background: transparent; }');
    expect(css).toContain('.dark .md-rendu .callout[data-callout="note"] { --callout:');
  });
});

describe('encadresPourTypst', () => {
  it('le marqueur devient un titre gras, numéroté ; le code reste tel quel', async () => {
    const { encadresPourTypst } = await import('@/lib/lms/encadres');
    const t = lesTypes(null);
    const texte = '> [!theorem] TVI\n> Soit f.\n\n> [!proof]-\n> Dichotomie.\n\n> [!theorem]\n> Bis.\n\n```\n> [!note] x\n```';
    expect(encadresPourTypst(texte, t)).toBe('> **Théorème 1 — TVI**\\\n> Soit f.\n\n> **Démonstration**\\\n> Dichotomie.\n\n> **Théorème 2**\\\n> Bis.\n\n```\n> [!note] x\n```');
  });
});

// 6 nov. 2026 : le résultat encadré, sans titre.
describe('le résultat encadré, pour Typst', () => {
  it('[!important] devient un cadre, sans étiquette ; le titre de l’auteur reste, en texte', () => {
    expect(encadresPourTypst('Avant.\n\n> [!important]\n> $x = 2$ et **donc**\n> - un\n\nAprès.', ENCADRES_INTEGRES)).toBe(
      'Avant.\n\n<encadre>\n\n$x = 2$ et **donc**\n- un\n\n</encadre>\n\n\nAprès.'
    );
    expect(encadresPourTypst('> [!important] Résultat\n> $x=2$', ENCADRES_INTEGRES)).toBe('<encadre>\n\nRésultat\n\n$x=2$\n\n</encadre>');
  });
  it('les autres encadrés gardent leur titre', () => {
    expect(encadresPourTypst('> [!tip]\n> astuce', ENCADRES_INTEGRES)).toBe('> **Tip**\\\n> astuce');
  });
});
