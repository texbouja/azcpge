import { describe, expect, it, vi } from 'vitest';

vi.mock('@/db/client', () => ({ baseSis: vi.fn() }));
vi.mock('@/lib/stalwart/credentials', () => ({ getStalwartCredentials: vi.fn() }));

import { peutEcrire, peutLire, type Acteur, type PublicationDroits, type Relations } from '@/lib/lms/acces';

const acteur = (plus: Partial<Acteur> = {}): Acteur =>
  ({
    adresse: 'eleve@mpstar.ma',
    maintenant: '2026-09-28T10:00',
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
  retireeLe: null, directionAccede: true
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

describe('une publication d’archive', () => {
  const archive: Relations = { classes: new Map(), droits: new Map(), cohortes: new Map([['p1', ['k1']]]), finDe: new Map([['k1', '2026-09-27']]) };
  const auteur = acteur({ adresse: 'prof@mpstar.ma', cohortes: { membre: new Set(), animees: new Map([['k1', 'editer']]) } });

  it('ne s’écrit plus, pas même par son auteur, ni par l’administration', () => {
    expect(peutEcrire(auteur, pub, archive)).toBe(false);
    expect(peutEcrire(acteur({ administrer: true }), pub, archive)).toBe(false);
  });

  it('se lit encore : membres et auteur', () => {
    expect(peutLire(auteur, pub, archive)).toBe(true);
    expect(peutLire(acteur({ cohortes: { membre: new Set(['k1']), animees: new Map() } }), pub, archive)).toBe(true);
  });

  it('le jour de sa fin, l’activité vit encore', () => {
    const ceJour: Relations = { ...archive, finDe: new Map([['k1', '2026-09-28']]) };
    expect(peutEcrire(auteur, pub, ceJour)).toBe(true);
  });

  it('adressée aussi à une classe, elle n’est pas une archive', () => {
    const mixte: Relations = { ...archive, classes: new Map([['p1', ['mp1']]]) };
    expect(peutEcrire(auteur, pub, mixte)).toBe(true);
  });
});
