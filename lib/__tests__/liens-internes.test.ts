import { describe, expect, it } from 'vitest';
import { cheminInterne } from '@/lib/lms/liens-internes';

const ici = 'https://az.mpstar.ma';

/** **Les liens d'un texte qui mènent dans l'application** : le routeur les suit, dans la langue de la session. */
describe('cheminInterne', () => {
  it('un chemin du socle, tel quel', () => {
    expect(cheminInterne('/mur/sujets/mathematiques/og', ici)).toBe('/mur/sujets/mathematiques/og');
  });

  it('la langue retirée, la requête et l’ancre gardées', () => {
    expect(cheminInterne('/fr/mur/articles?x=1#suite', ici)).toBe('/mur/articles?x=1#suite');
    expect(cheminInterne('https://az.mpstar.ma/en/mur', ici)).toBe('/mur');
    expect(cheminInterne('/frise', ici)).toBe('/frise');
  });

  it('ni un autre site, ni une ancre seule, ni une API', () => {
    expect(cheminInterne('https://py.mpstar.ma', ici)).toBeNull();
    expect(cheminInterne('#partie-1', ici)).toBeNull();
    expect(cheminInterne('/api/lms/mur/x/fichiers/a.pdf', ici)).toBeNull();
    expect(cheminInterne('mailto:a@b.c', ici)).toBeNull();
  });
});
