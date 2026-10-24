import { describe, expect, it } from 'vitest';
import { decouper, lireLaTaille } from '@/lib/sis/inclusions';
import { rendreMarkdown } from '@/lib/lms/rendu-markdown';
import { markdownEnTiptap, tiptapEnMarkdown } from '@/lib/sis/tiptap-markdown';
import { fichiersAppeles } from '@/lib/lms/fichiers-appeles';
import { renommerLesImages } from '@/lib/sis/banque';
import { enoncesEnTypst } from '@/lib/sis/planche';

// La taille d'une image, à la manière d'Obsidian (0.32.12).

describe('lire la taille', () => {
  it('une largeur, ou une largeur et une hauteur ; un alias n’en est pas une', () => {
    expect(lireLaTaille('300')).toEqual({ largeur: 300, hauteur: null });
    expect(lireLaTaille(' 300x200 ')).toEqual({ largeur: 300, hauteur: 200 });
    expect(lireLaTaille('une légende')).toBeNull();
    expect(lireLaTaille('0')).toBeNull();
    expect(lireLaTaille(undefined)).toBeNull();
  });
});

describe('partout où une inclusion se lit', () => {
  const images = new Map([['figure.png', '/f']]);

  it('à l’écran : l’image prend sa taille ; un alias s’ignore', () => {
    expect(rendreMarkdown('![[figure.png|300]]', { images })).toContain('style="width: 300px;"');
    expect(rendreMarkdown('![[figure.png|300x200]]', { images })).toContain('height: 200px');
    const alias = rendreMarkdown('![[figure.png|la figure]]', { images });
    expect(alias).toContain('src="/f"');
    expect(alias).not.toContain('style=');
  });

  it('au PDF : la pièce porte sa taille, et Typst la reçoit en points', () => {
    expect(decouper('![[figure.png#2|400]]', new Set(['figure.png']))).toEqual([{ fichier: 'figure.png', page: 2, taille: { largeur: 400, hauteur: null } }]);
    const typst = enoncesEnTypst([{ depot: { chemin: '/figure.png', pages: null, taille: { largeur: 300, hauteur: null } } }], false);
    expect(typst).toContain('width: calc.min(225pt, taille.width)');
  });

  it('l’éditeur riche la garde en enregistrant', () => {
    expect(tiptapEnMarkdown(markdownEnTiptap('![[figure.png|300x200]]')).trim()).toBe('![[figure.png|300x200]]');
  });

  it('le fichier reste appelé, et se renomme avec sa taille', () => {
    expect(fichiersAppeles('![[figure.png|300]]', ['figure.png'])).toEqual(['figure.png']);
    expect(renommerLesImages('![[figure.png|300]]', new Map([['figure.png', 'figure-2.png']]))).toBe('![[figure-2.png|300]]');
  });
});
