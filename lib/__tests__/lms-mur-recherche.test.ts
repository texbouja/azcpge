import { describe, expect, it } from 'vitest';
import { lireLesFiltresDuMur, requeteDeRecherche, retenueParLeFiltre, valeursDuFiltre, type Facettes } from '@/lib/lms/annonces';

describe('la recherche du mur (0.34.1)', () => {
  it('chaque mot, un début de mot ; tous requis', () => expect(requeteDeRecherche('Trigo  form')).toBe('trigo:* & form:*'));
  it('les accents restent : la base les retire', () => expect(requeteDeRecherche('Intégrales')).toBe('intégrales:*'));
  it('ni opérateur ni ponctuation ne passent', () => expect(requeteDeRecherche("a' | !b & (c):*")).toBe('a:* & b:* & c:*'));
  it('sans mot, pas de recherche', () => expect(requeteDeRecherche(' -- ')).toBeNull());
});

describe('le filtre du mur (0.34.1)', () => {
  const f: Facettes = { matiere: ['Mathématiques'], classe: ['MPSI 1', 'MP 2'], auteur: ['A. Prof'] };
  it('sans filtre, tout passe', () => expect(retenueParLeFiltre(f, [])).toBe(true));
  it('deux valeurs d’un critère s’additionnent', () =>
    expect(retenueParLeFiltre(f, [{ critere: 'classe', valeur: 'PSI' }, { critere: 'classe', valeur: 'MP 2' }])).toBe(true));
  it('deux critères se cumulent', () =>
    expect(retenueParLeFiltre(f, [{ critere: 'classe', valeur: 'MP 2' }, { critere: 'matiere', valeur: 'Physique' }])).toBe(false));
  it('une annonce sans matière ne passe pas un filtre de matière', () =>
    expect(retenueParLeFiltre({ ...f, matiere: [] }, [{ critere: 'matiere', valeur: 'Mathématiques' }])).toBe(false));
  it('l’adresse se lit, un critère inconnu s’ignore', () =>
    expect(lireLesFiltresDuMur(['classe:MP 2', 'role:x', 'auteur:a:b', 'rien'])).toEqual([
      { critere: 'classe', valeur: 'MP 2' },
      { critere: 'auteur', valeur: 'a:b' }
    ]));
  it('les valeurs proposées : une fois chacune, rangées', () =>
    expect(valeursDuFiltre([f, { matiere: ['Mathématiques'], classe: ['MP 10'], auteur: ['A. Prof'] }])).toEqual([
      { critere: 'auteur', valeur: 'A. Prof' },
      { critere: 'classe', valeur: 'MP 2' },
      { critere: 'classe', valeur: 'MP 10' },
      { critere: 'classe', valeur: 'MPSI 1' },
      { critere: 'matiere', valeur: 'Mathématiques' }
    ]));
});
