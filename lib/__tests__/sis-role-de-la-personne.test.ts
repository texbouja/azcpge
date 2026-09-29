import { describe, expect, it } from 'vitest';
import { fonctionDeLaPersonne, inscritLaDirection, roleDeLaPersonne } from '@/lib/sis/fonctions';

const aucune = new Map();

describe('le rôle se lit à l’écran d’inscription', () => {
  it('Enseignants → tutor, même sans affectation (le colleur extérieur)', () => {
    expect(roleDeLaPersonne({ email: 'colleur@mpstar.ma', statut: 'enseignant' }, aucune)).toBe('tutor');
    expect(roleDeLaPersonne({ email: 'prof@mpstar.ma', statut: 'enseignant', enseigne: true }, aucune)).toBe('tutor');
  });
  it('Administration → staff ; Direction → superStaff', () => {
    expect(roleDeLaPersonne({ email: 'x@mpstar.ma', statut: 'administration' }, aucune)).toBe('staff');
    expect(roleDeLaPersonne({ email: 'x@mpstar.ma', statut: 'direction' }, aucune)).toBe('superStaff');
  });
  it('candidat, élève, ancien → eleve', () => {
    for (const statut of ['candidat', 'eleve', 'ancien']) expect(roleDeLaPersonne({ email: 'e@mpstar.ma', statut }, aucune)).toBe('eleve');
  });
  it('la table des fonctions l’emporte encore, le temps de la reprise', () => {
    expect(roleDeLaPersonne({ email: 'bakal.najia@mpstar.ma', statut: 'administration' }, new Map([['bakal.najia', 'superStaff' as const]]))).toBe('superStaff');
  });
  it('la fonction, pour les groupes de la direction : nulle hors administration', () => {
    expect(fonctionDeLaPersonne({ email: 'x@mpstar.ma', statut: 'direction' }, aucune)).toBe('superStaff');
    expect(fonctionDeLaPersonne({ email: 'x@mpstar.ma', statut: 'enseignant' }, aucune)).toBeNull();
  });
});

describe('qui inscrit à la direction', () => {
  it('l’administrateur applicatif seul ; le superStaff tient tout le reste', () => {
    expect(inscritLaDirection(['admin'])).toBe(true);
    expect(inscritLaDirection(['superStaff'])).toBe(false);
    expect(inscritLaDirection(['staff'])).toBe(false);
  });
});
