import { describe, expect, it } from 'vitest';
import { estUneImage, nomDuFichier, typeDuNom } from '@/lib/lms/mur-fichiers';

/** **Les fichiers du Mur** (0.66) : ce qui s'admet, sous quel nom, avec quel type. */
describe('les fichiers du Mur', () => {
  it('un nom que ![[…]] lira : ni crochets, ni barre, ni dièse, ni chemin', () => {
    expect(nomDuFichier('corde vibrante.jpg')).toBe('corde vibrante.jpg');
    expect(nomDuFichier('a[b]|c#d.png')).toBe('a-b-c-d.png');
    expect(nomDuFichier('../../etc/x.svg')).toBe('..-..-etc-x.svg');
    expect(nomDuFichier('  figure.SVG  ')).toBe('figure.SVG');
  });

  it('les formats des pièces, le SVG et les textes à télécharger ; rien d’autre', () => {
    expect(nomDuFichier('cours.pdf')).toBe('cours.pdf');
    expect(nomDuFichier('guide.md')).toBe('guide.md');
    expect(nomDuFichier('feuille.ipynb')).toBe('feuille.ipynb');
    expect(nomDuFichier('script.py')).toBe('script.py');
    expect(nomDuFichier('page.html')).toBeNull();
    expect(nomDuFichier('script.js')).toBeNull();
    expect(nomDuFichier('sans-extension')).toBeNull();
    expect(nomDuFichier('illustration')).toBeNull();
  });

  it('le type vient de l’extension, jamais du navigateur', () => {
    expect(typeDuNom('figure.svg')).toBe('image/svg+xml');
    expect(typeDuNom('photo.JPG')).toBe('image/jpeg');
    expect(typeDuNom('cours.pdf')).toBe('application/pdf');
    expect(typeDuNom('guide.md')).toBe('text/markdown; charset=utf-8');
    expect(typeDuNom('inconnu.xyz')).toBe('application/octet-stream');
  });

  it('l’illustration est une image', () => {
    expect(estUneImage('a.png')).toBe(true);
    expect(estUneImage('a.svg')).toBe(true);
    expect(estUneImage('a.pdf')).toBe(false);
  });
});
