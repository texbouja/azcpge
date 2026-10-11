import { describe, expect, it, vi } from 'vitest';

vi.mock('@/db/client', () => ({ baseSis: vi.fn() }));
vi.mock('@/lib/stalwart/credentials', () => ({ getStalwartCredentials: vi.fn() }));

import { droitsSurLAnnonce, type Lecteur, type PublicDAnnonce } from '@/lib/lms/annonces';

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
});
