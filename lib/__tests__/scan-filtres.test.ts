import { describe, expect, it } from 'vitest';
import { borner, filtrer, type Pixels } from '@/lib/scan/filtres';

/** Une page grise inégalement éclairée, avec un trait sombre au milieu. */
function page(largeur = 64, hauteur = 64): Pixels {
  const data = new Uint8ClampedArray(largeur * hauteur * 4);
  for (let y = 0; y < hauteur; y++) {
    for (let x = 0; x < largeur; x++) {
      const fond = 120 + Math.round((x / largeur) * 100); // une ombre à gauche
      const trait = y >= 30 && y <= 33 ? 60 : 0;
      const i = 4 * (y * largeur + x);
      data[i] = data[i + 1] = data[i + 2] = fond - trait;
      data[i + 3] = 255;
    }
  }
  return { data, width: largeur, height: hauteur };
}

const valeur = (p: Pixels, x: number, y: number) => p.data[4 * (y * p.width + x)];

describe('scanner (0.27) — les filtres', () => {
  it('texte : le trait noir, le fond blanc, ombre comprise', () => {
    const p = page();
    filtrer(p, 'texte');
    expect(valeur(p, 5, 31)).toBe(0); // le trait, dans l'ombre
    expect(valeur(p, 58, 31)).toBe(0); // le trait, en pleine lumière
    expect(valeur(p, 5, 10)).toBe(255); // le fond, dans l'ombre
    expect(valeur(p, 58, 10)).toBe(255);
    expect(new Set(Array.from(p.data.filter((_, i) => i % 4 === 0)))).toEqual(new Set([0, 255]));
  });

  it('gris : trois canaux égaux, contraste étiré', () => {
    const p = page();
    filtrer(p, 'gris');
    expect(valeur(p, 10, 10)).toBe(p.data[4 * (10 * 64 + 10) + 1]);
    const canal = Array.from(p.data.filter((_, i) => i % 4 === 0));
    expect(Math.max(...canal) - Math.min(...canal)).toBeGreaterThan(200);
  });

  it('une page se ramène sous la borne, proportions gardées', () => {
    expect(borner(4000, 3000)).toEqual({ largeur: 1700, hauteur: 1275 });
    expect(borner(800, 600)).toEqual({ largeur: 800, hauteur: 600 });
  });
});
