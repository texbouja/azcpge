import { describe, expect, it, vi } from 'vitest';

vi.mock('@/db/client', () => ({ baseSis: vi.fn() }));

import { atteint, lireLePublic } from '@/lib/lms/public-d-article';

/** **Le public d'un article** (27 oct.) : des filières, des années ; tout coché, tout le centre. */
const offert = { filieres: ['ECS', 'MP'], annees: [1, 2] };

describe('le public demandé', () => {
  it('tout coché revient à tout le centre ; une valeur inconnue ne passe pas', () => {
    expect(lireLePublic({ filieres: ['ECS', 'MP'], annees: [1, 2] }, offert)).toEqual({ filieres: [], annees: [] });
    expect(lireLePublic({ filieres: ['MP', 'PSI'], annees: [2, 7] }, offert)).toEqual({ filieres: ['MP'], annees: [2] });
    expect(lireLePublic({}, offert)).toEqual({ filieres: [], annees: [] });
  });

  it('une filière seule vise ses deux années', () => {
    const a = { auteur: 'x@mpstar.ma', filieres: ['ECS'], annees: [] as number[] };
    expect(atteint([{ filiere: 'ECS', annee: 1 }], 'e@mpstar.ma', a)).toBe(true);
    expect(atteint([{ filiere: 'MP', annee: 2 }], 'e@mpstar.ma', a)).toBe(false);
  });
});
