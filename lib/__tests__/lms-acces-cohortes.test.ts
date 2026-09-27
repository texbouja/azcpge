import { describe, expect, it, vi } from 'vitest';

vi.mock('@/db/client', () => ({ baseSis: vi.fn() }));
vi.mock('@/lib/stalwart/credentials', () => ({ getStalwartCredentials: vi.fn() }));

import { peutEcrire, peutLire, type Acteur, type PublicationDroits, type Relations } from '@/lib/lms/acces';

const acteur = (plus: Partial<Acteur> = {}): Acteur =>
  ({
    adresse: 'eleve@mpstar.ma',
    tout: false,
    publier: false,
    administrer: false,
    cours: [],
    enseignes: [],
    espaces: [],
    cohortes: { membre: new Set<string>(), animees: new Map<string, string>() },
    ...plus
  }) as unknown as Acteur;

const pub: PublicationDroits = {
  id: 'p1',
  auteur: 'prof@mpstar.ma',
  annee: '2026-2027',
  matiereId: 'mathematiques',
  espace: null,
  publieeLe: new Date('2026-09-27T10:00:00Z'),
  retireeLe: null
};
const relations: Relations = { classes: new Map(), droits: new Map(), cohortes: new Map([['p1', ['k1']]]) };

describe('une publication adressée à une cohorte', () => {
  it('ses membres la lisent', () => {
    expect(peutLire(acteur({ cohortes: { membre: new Set(['k1']), animees: new Map() } }), pub, relations)).toBe(true);
  });

  it('un élève hors de la cohorte ne la lit pas', () => {
    expect(peutLire(acteur({ cohortes: { membre: new Set(['k2']), animees: new Map() } }), pub, relations)).toBe(false);
  });

  it('non encore visible, ou retirée, un membre ne la lit pas', () => {
    const membre = acteur({ cohortes: { membre: new Set(['k1']), animees: new Map() } });
    expect(peutLire(membre, { ...pub, publieeLe: null }, relations)).toBe(false);
    expect(peutLire(membre, { ...pub, retireeLe: new Date() }, relations)).toBe(false);
  });

  it('un encadrant la lit ; il la modifie si la cohorte lui donne editer', () => {
    const lecteur = acteur({ adresse: 'collegue@mpstar.ma', cohortes: { membre: new Set(), animees: new Map([['k1', 'lire']]) } });
    const editeur = acteur({ adresse: 'collegue@mpstar.ma', cohortes: { membre: new Set(), animees: new Map([['k1', 'editer']]) } });
    expect(peutLire(lecteur, pub, relations)).toBe(true);
    expect(peutEcrire(lecteur, pub, relations)).toBe(false);
    expect(peutEcrire(editeur, pub, relations)).toBe(true);
  });

  it('un membre ne la modifie jamais', () => {
    expect(peutEcrire(acteur({ cohortes: { membre: new Set(['k1']), animees: new Map() } }), pub, relations)).toBe(false);
  });
});
