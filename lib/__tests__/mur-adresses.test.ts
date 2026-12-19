import { describe, expect, it } from 'vitest';
import { adresseDuMur, lireLeCheminDuMur, matiereDesTemoignages } from '@/lib/mur/adresses';

/** **Les adresses du Mur** (0.60) : les siennes, et celles d'avant, qui y mènent. */
describe('les adresses d’avant le Mur', () => {
  it.each([
    ['/lms/annonces', '/mur/annonces'],
    ['/lms/annonces/a1', '/mur/annonces/a1'],
    ['/lms/blog', '/mur/articles'],
    ['/lms/blog/b1', '/mur/articles/b1'],
    ['/lms/programmes/math-mp-mpi', '/mur/programmes/math-mp-mpi'],
    ['/lms/temoignages/2026', '/mur/temoignages/mathematiques'],
    ['/lms/temoignages/2026/planches', '/mur/temoignages/mathematiques/planches'],
  ])('%s mène à %s', (avant, apres) => {
    expect(adresseDuMur(avant)).toBe(apres);
  });

  it('les adresses du LMS restent les siennes', () => {
    expect(adresseDuMur('/lms')).toBeNull();
    expect(adresseDuMur('/lms/cours/mp/maths')).toBeNull();
    expect(adresseDuMur('/lms/colles/programme')).toBeNull();
  });
});

describe('un chemin du Mur', () => {
  it('l’écran, et ce qui y est ouvert', () => {
    expect(lireLeCheminDuMur([])).toEqual({ base: '', id: null, entre: false });
    expect(lireLeCheminDuMur(['annonces', 'a1'])).toEqual({ base: '/mur/annonces', id: 'a1', entre: false });
    expect(lireLeCheminDuMur(['temoignages', 'mathematiques', 'planches'])).toEqual({ base: '/mur/temoignages/mathematiques', id: null, entre: true });
    expect(lireLeCheminDuMur(['tutoriels', 't1'])).toEqual({ base: '/mur/tutoriels', id: 't1', entre: false });
    expect(lireLeCheminDuMur(['programmes-ma'])).toEqual({ base: '/mur/programmes-ma', id: null, entre: false });
    expect(lireLeCheminDuMur(['sujets', 'mathematiques', 'n7'])).toEqual({ base: '/mur/sujets/mathematiques', id: 'n7', entre: false });
    expect(lireLeCheminDuMur(['temoignages', '../x']).base).toBe('');
  });

  it('la matière d’un écran des témoignages', () => {
    expect(matiereDesTemoignages('/mur/temoignages/mathematiques')).toBe('mathematiques');
    expect(matiereDesTemoignages('/mur/annonces')).toBeNull();
  });
});
