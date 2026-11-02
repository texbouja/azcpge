import { describe, expect, it, vi } from 'vitest';

vi.mock('@/db/client', () => ({ baseSis: vi.fn() }));
vi.mock('@/lib/stalwart/credentials', () => ({ getStalwartCredentials: vi.fn() }));

import { peutEcrire, peutLire, publieeAuxEleves, type Acteur, type PublicationDroits, type Relations } from '@/lib/lms/acces';

// 0.02.7 : la direction et sisadmin voient ce que voient les élèves (0.20,
// 0.21) ; sisadmin le corrige ; les espaces entre professeurs leur restent
// fermés.

const acteur = (plus: Partial<Acteur> = {}): Acteur =>
  ({
    adresse: 'quelquun@mpstar.ma',
    maintenant: '2026-10-05T10:00',
    tout: false,
    publier: false,
    administrer: false,
    cours: [],
    enseignes: [],
    espaces: [],
    cohortes: { membre: new Set<string>(), animees: new Map<string, string>() },
    ...plus
  }) as unknown as Acteur;
const direction = acteur({ adresse: 'direction@mpstar.ma', tout: true });
const sisadmin = acteur({ adresse: 'sisadmin@mpstar.ma', tout: true, administrer: true });

const base: PublicationDroits = {
  id: 'p', auteur: 'prof@mpstar.ma', annee: '2026-2027', matiereId: 'm', espace: null,
  publieeLe: new Date('2026-10-04T10:00:00Z'), retireeLe: null, directionAccede: true
};
const aUneClasse: Relations = { classes: new Map([['p', ['c']]]), droits: new Map(), cohortes: new Map() };
const aUneCohorte: Relations = { classes: new Map(), droits: new Map(), cohortes: new Map([['p', ['k']]]) };
const sansCible: Relations = { classes: new Map(), droits: new Map(), cohortes: new Map() };

describe('publieeAuxEleves', () => {
  it('parue, non retirée, adressée à une classe ou une cohorte', () => {
    expect(publieeAuxEleves(base, aUneClasse)).toBe(true);
    expect(publieeAuxEleves(base, aUneCohorte)).toBe(true);
  });
  it('ni un brouillon, ni une publication retirée, ni un espace, ni sans cible', () => {
    expect(publieeAuxEleves({ ...base, publieeLe: null }, aUneClasse)).toBe(false);
    expect(publieeAuxEleves({ ...base, retireeLe: new Date() }, aUneClasse)).toBe(false);
    expect(publieeAuxEleves({ ...base, espace: 'maths-mpsi' }, sansCible)).toBe(false);
    expect(publieeAuxEleves(base, sansCible)).toBe(false);
  });
});

describe('la direction', () => {
  it('lit ce qui est publié aux élèves, sans l’écrire', () => {
    expect(peutLire(direction, base, aUneClasse)).toBe(true);
    expect(peutEcrire(direction, base, aUneClasse)).toBe(false);
  });
  it('ne lit pas un espace entre professeurs', () => {
    expect(peutLire(direction, { ...base, espace: 'maths-mpsi' }, sansCible)).toBe(false);
  });
});

describe('sisadmin', () => {
  it('lit et corrige ce qui est publié aux élèves', () => {
    expect(peutLire(sisadmin, base, aUneClasse)).toBe(true);
    expect(peutEcrire(sisadmin, base, aUneCohorte)).toBe(true);
  });
  it('ne lit ni n’écrit un espace entre professeurs, ni un brouillon d’autrui', () => {
    expect(peutLire(sisadmin, { ...base, espace: 'maths-mpsi' }, sansCible)).toBe(false);
    expect(peutEcrire(sisadmin, { ...base, espace: 'maths-mpsi' }, sansCible)).toBe(false);
    expect(peutLire(sisadmin, { ...base, publieeLe: null }, aUneClasse)).toBe(false);
  });
  it('un membre de l’espace le lit toujours', () => {
    const prof = acteur({ adresse: 'collegue@mpstar.ma', espaces: [{ id: 'maths-mpsi' }] as unknown as Acteur['espaces'] });
    expect(peutLire(prof, { ...base, espace: 'maths-mpsi' }, sansCible)).toBe(true);
  });
});

// 0.20.7 : l'auteur ferme sa publication à la direction ; l'administrateur,
// qui voit ce qu'elle voit, ne la lit plus non plus. Ses élèves, si.
describe('fermée à la direction', () => {
  const fermee = { ...base, directionAccede: false };
  it('ni la direction ni sisadmin ne la lisent, ni ne la corrigent', () => {
    expect(peutLire(direction, fermee, aUneClasse)).toBe(false);
    expect(peutLire(sisadmin, fermee, aUneCohorte)).toBe(false);
    expect(peutEcrire(sisadmin, fermee, aUneClasse)).toBe(false);
  });
  it('son auteur la lit et l’écrit', () => {
    const auteur = acteur({ adresse: 'prof@mpstar.ma' });
    expect(peutEcrire(auteur, fermee, aUneClasse)).toBe(true);
  });
  it('un membre de la direction qui l’atteint à un autre titre la lit', () => {
    const nomme: Relations = { ...aUneClasse, droits: new Map([['p', [{ adresse: 'direction@mpstar.ma', acces: 'lecture' }]]]) };
    expect(peutLire(direction, fermee, nomme)).toBe(true);
  });
});
