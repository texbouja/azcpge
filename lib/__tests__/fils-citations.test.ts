import { describe, expect, it } from 'vitest';
import { citationEnCours, clesCitees, decouper } from '@/lib/fils/citations';

/** Citer dans un fil (0.23.1) : `@identifiant`, jamais une adresse courriel. */
describe('clesCitees', () => {
  it('les identifiants, une fois, en minuscules', () => {
    expect(clesCitees('@AitFares.Adam et (@boujaida.sadik), encore @aitfares.adam.')).toEqual(['aitfares.adam', 'boujaida.sadik']);
  });

  it('une adresse courriel n’est pas une citation', () => {
    expect(clesCitees('écrire à sisadmin@mpstar.ma ou a.b@c.d')).toEqual([]);
  });

  it('un @ seul ne cite personne', () => {
    expect(clesCitees('@ demain, @-')).toEqual([]);
  });
});

describe('decouper', () => {
  it('nomme ce qu’il connaît, laisse le reste en texte', () => {
    expect(decouper('Merci @aitfares.adam, et @inconnu.x !', { 'aitfares.adam': 'Adam AIT FARES' })).toEqual([
      { texte: 'Merci ' },
      { cle: 'aitfares.adam', nom: 'Adam AIT FARES' },
      { texte: ', et @inconnu.x !' },
    ]);
  });
});

describe('citationEnCours', () => {
  it('le mot qui commence par @ juste avant le curseur', () => {
    expect(citationEnCours('Bonjour @ait')).toEqual({ debut: 8, frappe: 'ait' });
    expect(citationEnCours('@')).toEqual({ debut: 0, frappe: '' });
    expect(citationEnCours('(@Ada')).toEqual({ debut: 1, frappe: 'Ada' });
  });

  it('rien au milieu d’une adresse ni après une espace', () => {
    expect(citationEnCours('sisadmin@mps')).toBeNull();
    expect(citationEnCours('@ait ')).toBeNull();
  });
});
