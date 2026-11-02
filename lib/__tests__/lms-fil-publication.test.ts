import { describe, expect, it, vi } from 'vitest';

vi.mock('@/db/client', () => ({ baseSis: vi.fn() }));
vi.mock('@/lib/stalwart/credentials', () => ({ getStalwartCredentials: vi.fn() }));

import type { Acteur, PublicationDroits, Relations } from '@/lib/lms/acces';
import { droitsSurLeFil, lienDeLaPublication } from '@/lib/lms/fil-publication';

const acteur = (plus: Partial<Acteur> = {}): Acteur =>
  ({
    adresse: 'eleve@mpstar.ma',
    maintenant: '2026-09-30T10:00',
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
const relations = (fin = '2027-06-30'): Relations => ({
  classes: new Map(),
  droits: new Map(),
  cohortes: new Map([['p1', ['k1']]]),
  finDe: new Map([['k1', fin]])
});
const membre = { membre: new Set(['k1']), animees: new Map<string, string>() };
const aucun = { createurs: new Set<string>(), droits: new Map([['k1', { membres: 'commenter', animateurs: 'editer' }]]) };
const avec = (createurs: string[], membres = 'commenter', animateurs = 'editer') => ({ createurs: new Set(createurs), droits: new Map([['k1', { membres, animateurs }]]) });

describe('la discussion d’une publication', () => {
  it('l’élève qui la lit écrit, sans modérer', () => {
    expect(droitsSurLeFil(acteur({ cohortes: membre }), pub, relations(), aucun)).toEqual({ lire: true, ecrire: true, moderer: false });
  });

  it('qui ne la lit pas n’en voit rien', () => {
    expect(droitsSurLeFil(acteur(), pub, relations(), aucun)).toEqual({ lire: false, ecrire: false, moderer: false });
  });

  it('le spectateur (consulter_tout) lit sans écrire ni modérer', () => {
    expect(droitsSurLeFil(acteur({ adresse: 'direction@mpstar.ma', tout: true }), pub, relations(), aucun)).toEqual({ lire: true, ecrire: false, moderer: false });
  });

  it('l’auteur modère', () => {
    expect(droitsSurLeFil(acteur({ adresse: 'prof@mpstar.ma' }), pub, relations(), aucun)).toMatchObject({ ecrire: true, moderer: true });
  });

  it('le créateur d’une activité visée modère ; un animateur non', () => {
    const createurs = avec(['collegue@mpstar.ma']);
    const createur = acteur({ adresse: 'collegue@mpstar.ma', cohortes: { membre: new Set(), animees: new Map([['k1', 'editer']]) } });
    const animateur = acteur({ adresse: 'autre@mpstar.ma', cohortes: { membre: new Set(), animees: new Map([['k1', 'editer']]) } });
    expect(droitsSurLeFil(createur, pub, relations(), createurs).moderer).toBe(true);
    expect(droitsSurLeFil(animateur, pub, relations(), createurs)).toMatchObject({ lire: true, moderer: false });
  });

  it('le droit de l’activité décide : « lire » lit le fil sans y écrire', () => {
    expect(droitsSurLeFil(acteur({ cohortes: membre }), pub, relations(), avec([], 'lire'))).toEqual({ lire: true, ecrire: false, moderer: false });
    expect(droitsSurLeFil(acteur({ cohortes: membre }), pub, relations(), avec([], 'editer')).ecrire).toBe(true);
    const animateur = acteur({ adresse: 'autre@mpstar.ma', cohortes: { membre: new Set(), animees: new Map([['k1', 'lire']]) } });
    expect(droitsSurLeFil(animateur, pub, relations(), avec([], 'commenter', 'lire')).ecrire).toBe(false);
  });

  it('lue par sa classe, elle s’écrit quel que soit le droit d’une activité', () => {
    const rel: Relations = { ...relations(), classes: new Map([['p1', ['mp2']]]) };
    const eleve = acteur({ cours: [{ classeId: 'mp2', matiereId: 'mathematiques', annee: '2026-2027' }] as unknown as Acteur['cours'] });
    expect(droitsSurLeFil(eleve, pub, rel, avec([], 'lire')).ecrire).toBe(true);
  });

  it('une archive se lit sans s’écrire', () => {
    expect(droitsSurLeFil(acteur({ cohortes: membre }), pub, relations('2026-09-01'), aucun)).toEqual({ lire: true, ecrire: false, moderer: false });
  });
});

describe('le lien de l’avis', () => {
  it('mène à la publication depuis son espace, son activité ou son cours', () => {
    expect(lienDeLaPublication('https://az', { ...pub, espace: 'e1' }, relations())).toBe('https://az/lms/espace/e1/p/p1');
    expect(lienDeLaPublication('https://az', pub, relations())).toBe('https://az/lms/activite/k1/p/p1');
    expect(lienDeLaPublication('https://az', pub, { classes: new Map([['p1', ['mp2']]]), droits: new Map(), cohortes: new Map() })).toBe('https://az/lms/cours/mp2/mathematiques/p/p1');
  });
});
