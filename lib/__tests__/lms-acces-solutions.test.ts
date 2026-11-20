import { describe, expect, it, vi } from 'vitest';

vi.mock('@/db/client', () => ({ baseSis: vi.fn() }));
vi.mock('@/lib/stalwart/credentials', () => ({ getStalwartCredentials: vi.fn() }));

import { voitLesSolutions, type Acteur, type PublicationDroits, type Relations } from '@/lib/lms/acces';

// 0194 : une publication qui cache ses solutions ne les sert qu'à qui l'écrit.

const acteur = (plus: Partial<Acteur> = {}): Acteur =>
  ({
    adresse: 'eleve@mpstar.ma',
    maintenant: '2026-11-20T10:00',
    tout: false,
    publier: false,
    administrer: false,
    cours: [{ classeId: 'c', matiereId: 'm', annee: '2026-2027' }],
    enseignes: [],
    espaces: [],
    cohortes: { membre: new Set<string>(), animees: new Map<string, string>() },
    ...plus
  }) as unknown as Acteur;

const cachees: PublicationDroits & { solutions: boolean } = {
  id: 'p', auteur: 'prof@mpstar.ma', annee: '2026-2027', matiereId: 'm', espace: null,
  publieeLe: new Date('2026-11-19T10:00:00Z'), retireeLe: null, directionAccede: true, solutions: false
};
const relations: Relations = { classes: new Map([['p', ['c']]]), droits: new Map([['p', [{ adresse: 'collegue@mpstar.ma', acces: 'ecriture' }, { adresse: 'lecteur@mpstar.ma', acces: 'lecture' }]]]), cohortes: new Map() };

describe('voitLesSolutions', () => {
  it('tout lecteur, quand elle les montre', () => {
    expect(voitLesSolutions(acteur(), { ...cachees, solutions: true }, relations)).toBe(true);
  });
  it('cachées : ni l’élève, ni la direction, ni un collègue lecteur', () => {
    expect(voitLesSolutions(acteur(), cachees, relations)).toBe(false);
    expect(voitLesSolutions(acteur({ adresse: 'direction@mpstar.ma', tout: true }), cachees, relations)).toBe(false);
    expect(voitLesSolutions(acteur({ adresse: 'lecteur@mpstar.ma' }), cachees, relations)).toBe(false);
  });
  it('cachées : l’auteur et qui l’écrit', () => {
    expect(voitLesSolutions(acteur({ adresse: 'prof@mpstar.ma' }), cachees, relations)).toBe(true);
    expect(voitLesSolutions(acteur({ adresse: 'collegue@mpstar.ma' }), cachees, relations)).toBe(true);
  });
});
