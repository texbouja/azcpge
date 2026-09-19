import { describe, it, expect } from 'vitest';
import { normaliserNom, normaliserPrenom, nomAffiche } from '@/lib/sis/noms';

// La convention dit où finit le nom et où commence le prénom — ce qu'aucune
// autre marque ne dit dans « Mohamed Taha Bangri ». Elle n'a aucun effet sur
// l'identité : l'adresse se forme en minuscules sans ponctuation.

describe('forme des noms', () => {
  it('met le nom en capitales et réduit les espaces', () => {
    expect(normaliserNom('  el   amrani ')).toBe('EL AMRANI');
    expect(normaliserNom('BANGRI')).toBe('BANGRI');
  });

  it('capitalise la première lettre de chaque prénom', () => {
    // Une personne peut en porter plusieurs : « Mohamed Taha », c'est deux
    // prénoms, chacun avec sa capitale.
    expect(normaliserPrenom('mohamed taha')).toBe('Mohamed Taha');
    expect(normaliserPrenom('MOHAMED TAHA')).toBe('Mohamed Taha');
  });

  it('ne coupe pas un prénom au tiret ni à l’apostrophe', () => {
    // `jean-pierre` est **un** prénom, pas deux. Capitaliser après le tiret
    // reviendrait à décider à la place des familles.
    expect(normaliserPrenom('jean-pierre')).toBe('Jean-pierre');
    expect(normaliserPrenom("d'arc")).toBe("D'arc");
  });

  it('rend la forme d’affichage du centre', () => {
    expect(nomAffiche('hamza', 'mouhtaj')).toBe('Hamza MOUHTAJ');
  });
});
