import { describe, expect, it } from 'vitest';
import { ENCADRES_INTEGRES, aGarder, feuilleDesEncadres, lesTypes } from '@/lib/lms/encadres';

describe('lesTypes', () => {
  it('rien de gardé : les types intégrés, démonstration et solution pliées', () => {
    const t = lesTypes(null);
    expect(t.map((x) => x.nom)).toEqual(ENCADRES_INTEGRES.map((x) => x.nom));
    expect(t.filter((x) => x.plie).map((x) => x.nom)).toEqual(['proof', 'solution']);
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
  it('une couleur par type, un compteur par numérotation, le style à part des pliés', () => {
    const css = feuilleDesEncadres(lesTypes(null));
    expect(css).toContain('.md-rendu .callout[data-callout="theorem"] { counter-increment: encadre-theoremes; }');
    expect(css).toContain('.md-rendu .callout[data-callout="exercise"] .callout-type-label::after { content: " " counter(encadre-exercices); }');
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
