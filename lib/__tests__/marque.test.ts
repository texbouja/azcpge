import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { cheminCss, cheminTypst, composerCss, composerTypst, lireLaMarque } from '@/lib/marque';

// Les couleurs du centre (chantier 0.04, lot 9).
//
// `marque/couleurs.json` est la source. Deux consommateurs en dérivent et ne
// peuvent pas la lire directement : une feuille CSS ne lit pas de JSON, et un
// paquet Typst ne sort pas de sa racine — vérifié sur la version posée,
// « path would escape the package root ».
//
// D'où des copies **versionnées**, et cette épreuve qui refait la génération
// en mémoire. La suite étant la porte de `bascule.sh`, une couleur changée
// sans régénération ne part jamais en ligne.

describe('les couleurs du centre', () => {
  const marque = lireLaMarque();

  it('la source porte les deux couleurs officielles', () => {
    expect(marque.bordeaux).toBe('#86171c');
    expect(marque.teal).toBe('#0a6d6b');
  });

  // Le bordeaux est déjà un rouge : si le teal lui ressemblait, le lecteur
  // devrait distinguer « institution » de « problème » à la nuance près.
  it('le signal est assez loin de la marque pour ne pas s’y confondre', () => {
    const rvb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const [r1, g1, b1] = rvb(marque.bordeaux);
    const [r2, g2, b2] = rvb(marque.teal);

    // Distance euclidienne en RVB : grossière, mais elle suffit à interdire
    // deux teintes voisines, et elle ne dépend d’aucune bibliothèque.
    const ecart = Math.hypot(r1 - r2, g1 - g2, b1 - b2);

    expect(ecart).toBeGreaterThan(120);
  });

  it('la feuille du socle correspond à la source', () => {
    expect(readFileSync(cheminCss(), 'utf8')).toBe(composerCss(marque));
  });

  it('le JSON du paquet Typst correspond à la source', () => {
    expect(readFileSync(cheminTypst(), 'utf8')).toBe(composerTypst(marque));
  });

  // Elle déclare, elle ne repeint pas : employer ces couleurs est une décision
  // d'écran, et elle se prend écran par écran.
  it('la feuille ne pose que des variables', () => {
    const css = readFileSync(cheminCss(), 'utf8');

    expect(css).toContain('--marque-bordeaux: #86171c;');
    expect(css).toContain('--marque-teal: #0a6d6b;');
    // Aucun sélecteur autre que `:root` — donc aucune règle appliquée.
    expect(css.match(/^[^\s/*].*\{/gm)).toEqual([':root {']);
  });
});
