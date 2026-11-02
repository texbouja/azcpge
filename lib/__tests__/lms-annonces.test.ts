import { describe, expect, it, vi } from 'vitest';

vi.mock('@/db/client', () => ({ baseSis: vi.fn() }));
vi.mock('@/lib/stalwart/credentials', () => ({ getStalwartCredentials: vi.fn() }));

import { droitsSurLAnnonce, lienDeLAnnonce, publicRetenu, type Lecteur, type PublicDAnnonce } from '@/lib/lms/annonces';

const lecteur = (plus: Partial<Lecteur> = {}): Lecteur => ({
  adresse: 'eleve@mpstar.ma',
  tout: false,
  classes: new Set(),
  cohortes: new Set(),
  personneId: 'e1',
  ...plus
});

const annonce = (plus: Partial<PublicDAnnonce> = {}): PublicDAnnonce => ({
  auteur: 'prof@mpstar.ma',
  retireeLe: null,
  classes: [],
  cohortes: [],
  personnes: [],
  ...plus
});

const RIEN = { lire: false, ecrire: false, moderer: false };
const LIT = { lire: true, ecrire: true, moderer: false };

describe('droitsSurLAnnonce', () => {
  it('le superStaff lit et commente tout, ne modère pas', () => {
    expect(droitsSurLAnnonce(lecteur({ adresse: 'dir@mpstar.ma', tout: true, personneId: null }), annonce())).toEqual(LIT);
  });

  it('le superStaff modère les siennes', () => {
    const dir = lecteur({ adresse: 'dir@mpstar.ma', tout: true });
    expect(droitsSurLAnnonce(dir, annonce({ auteur: 'dir@mpstar.ma' }))).toEqual({ lire: true, ecrire: true, moderer: true });
  });

  it("l'auteur lit et modère la sienne, même sans public qui l'inclue", () => {
    expect(droitsSurLAnnonce(lecteur({ adresse: 'prof@mpstar.ma' }), annonce())).toEqual({ lire: true, ecrire: true, moderer: true });
  });

  it("l'élève lit ce qui va à sa classe, à son activité, à son nom", () => {
    expect(droitsSurLAnnonce(lecteur({ classes: new Set(['mpsi1']) }), annonce({ classes: ['mpsi1'] }))).toEqual(LIT);
    expect(droitsSurLAnnonce(lecteur({ cohortes: new Set(['k1']) }), annonce({ cohortes: ['k1'] }))).toEqual(LIT);
    expect(droitsSurLAnnonce(lecteur(), annonce({ personnes: ['e1'] }))).toEqual(LIT);
  });

  it("l'élève ne lit pas ce qui va ailleurs", () => {
    expect(droitsSurLAnnonce(lecteur({ classes: new Set(['mpsi1']) }), annonce({ classes: ['mpsi2'], personnes: ['e2'] }))).toEqual(RIEN);
  });

  it("un professeur de la classe ne lit pas ce qui va à ses élèves (Sadik, 11 oct.)", () => {
    expect(droitsSurLAnnonce(lecteur({ adresse: 'autre@mpstar.ma', personneId: 'p2' }), annonce({ classes: ['mpsi1'] }))).toEqual(RIEN);
  });

  it('une annonce retirée ne se lit plus, pas même par son auteur', () => {
    const retiree = annonce({ retireeLe: new Date('2026-10-11T10:00:00Z'), classes: ['mpsi1'] });
    expect(droitsSurLAnnonce(lecteur({ adresse: 'prof@mpstar.ma' }), retiree)).toEqual(RIEN);
    expect(droitsSurLAnnonce(lecteur({ tout: true }), retiree)).toEqual(RIEN);
  });

  it("sans personne en base, le nom ne compte pas", () => {
    expect(droitsSurLAnnonce(lecteur({ personneId: null }), annonce({ personnes: ['e1'] }))).toEqual(RIEN);
  });

  it('l’annonce d’une publication fermée à la direction (0.20.7) : ses élèves la lisent, la direction non', () => {
    const fermee = annonce({ classes: ['mpsi1'], fermeeALaDirection: true });
    expect(droitsSurLAnnonce(lecteur({ adresse: 'dir@mpstar.ma', tout: true, personneId: null }), fermee)).toEqual(RIEN);
    expect(droitsSurLAnnonce(lecteur({ classes: new Set(['mpsi1']) }), fermee).lire).toBe(true);
  });
});

describe('lienDeLAnnonce', () => {
  const base = { matiereId: 'mathematiques', publicationId: null, cohorteId: null, classes: [] as string[], cohortes: [] as string[] };
  const de = (classes: string[] = [], cohortes: string[] = []) => ({ classes: new Set(classes), cohortes: new Set(cohortes) });

  it("une annonce libre n'a pas de lien", () => {
    expect(lienDeLAnnonce({ ...base, origine: 'libre', classes: ['mpsi1'] }, de(['mpsi1']))).toBeNull();
  });

  it('le cours, par la classe de qui lit', () => {
    expect(lienDeLAnnonce({ ...base, origine: 'cours', classes: ['mpsi1', 'mpsi2'] }, de(['mpsi2']))).toBe('/lms/cours/mpsi2/mathematiques');
    expect(lienDeLAnnonce({ ...base, origine: 'cours', classes: ['mpsi1', 'mpsi2'] }, de())).toBe('/lms/cours/mpsi1/mathematiques');
  });

  it("la publication, par l'activité quand qui lit n'y est que par elle", () => {
    const a = { ...base, origine: 'publication' as const, publicationId: 'p1', classes: ['mpsi1'], cohortes: ['k1'] };
    expect(lienDeLAnnonce(a, de(['mpsi1']))).toBe('/lms/cours/mpsi1/mathematiques/p/p1');
    expect(lienDeLAnnonce(a, de([], ['k1']))).toBe('/lms/activite/k1/p/p1');
    expect(lienDeLAnnonce({ ...a, classes: [] }, de())).toBe('/lms/activite/k1/p/p1');
  });

  it("l'activité formée", () => {
    expect(lienDeLAnnonce({ ...base, origine: 'activite', cohorteId: 'k1', cohortes: ['k1'] }, de())).toBe('/lms/activite/k1');
  });
});

describe('publicRetenu', () => {
  const inscrits = new Map([
    ['mpsi1', ['a', 'b']],
    ['mpsi2', ['c', 'd']]
  ]);

  it('une classe cochée en entier reste une classe', () => {
    expect(publicRetenu(['mpsi1'], ['a', 'b'], inscrits)).toEqual({ classes: ['mpsi1'], personnes: [] });
  });

  it("d'une classe cochée en partie, ses élèves un à un", () => {
    expect(publicRetenu(['mpsi1', 'mpsi2'], ['a', 'b', 'c'], inscrits)).toEqual({ classes: ['mpsi1'], personnes: ['c'] });
  });

  it('un élève hors des classes cochées ne compte pas', () => {
    expect(publicRetenu(['mpsi1'], ['c'], inscrits)).toEqual({ classes: [], personnes: [] });
  });

  it('une classe sans élève ne se retient pas', () => {
    expect(publicRetenu(['vide'], [], inscrits)).toEqual({ classes: [], personnes: [] });
  });
});

describe('courrierDAnnonce (0.34.5)', () => {
  it('le titre et le lien de la page, jamais le texte', async () => {
    const { courrierDAnnonce, pageDeLAnnonce } = await import('@/lib/lms/annonces');
    const lien = pageDeLAnnonce('https://az.mpstar.ma', 'a1');
    expect(lien).toBe('https://az.mpstar.ma/mur/annonces/a1');
    expect(courrierDAnnonce('Sortie du jeudi', lien)).toEqual({ sujet: 'Sortie du jeudi', corps: 'Sortie du jeudi\n\nhttps://az.mpstar.ma/mur/annonces/a1' });
  });
});
