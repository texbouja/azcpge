import { describe, it, expect } from 'vitest';
import { resoudreSousTitre } from '@/lib/branding/sous-titre';

// Le sous-titre était figé dans les traductions — « Webmail » — et un centre
// qui s'appelle autrement ne pouvait pas le dire. `{centre}` évite d'écrire le
// nom de l'établissement une seconde fois : deux endroits à corriger, c'est un
// endroit qu'on oublie.

describe('sous-titre de la connexion', () => {
  it('remplace le marqueur par le nom du centre', () => {
    expect(resoudreSousTitre('{centre}', 'MPSTAR')).toBe('MPSTAR');
    expect(resoudreSousTitre('Portail de {centre}', 'MPSTAR')).toBe('Portail de MPSTAR');
  });

  it('tolère les espaces et la casse du marqueur', () => {
    // Il est saisi à la main dans un champ d'administration.
    expect(resoudreSousTitre('{ Centre }', 'MPSTAR')).toBe('MPSTAR');
    expect(resoudreSousTitre('{CENTRE}', 'MPSTAR')).toBe('MPSTAR');
  });

  it('rend vide quand rien n’est réglé, pour que la traduction reprenne la main', () => {
    expect(resoudreSousTitre('', 'MPSTAR')).toBe('');
    expect(resoudreSousTitre('   ', 'MPSTAR')).toBe('');
  });

  it('laisse un sous-titre sans marqueur tel quel', () => {
    expect(resoudreSousTitre('Espace scolarité', 'MPSTAR')).toBe('Espace scolarité');
  });

  it('n’invente rien quand le nom du centre manque', () => {
    // Mieux vaut un sous-titre vide qu'un « Portail de  » avec un trou.
    expect(resoudreSousTitre('{centre}', '')).toBe('');
  });
});
