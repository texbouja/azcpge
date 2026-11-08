import { describe, expect, it } from 'vitest';
import { comparer, memePartage, nomDesDroits } from '@/lib/partages/comparer';
import { ECRITURE, LECTURE, TOUT } from '@/lib/lms/fichiers';

describe('comparer un partage (0.42, lot 5)', () => {
  it('exact : rien de plus, rien de moins, les mêmes droits', () => {
    expect(comparer({ a: TOUT, b: LECTURE }, { b: LECTURE, a: TOUT }, 'exact')).toBeNull();
    expect(comparer({ a: TOUT }, { a: TOUT, x: LECTURE }, 'exact')).toEqual({ manquants: [], enTrop: ['x'], differents: [] });
    expect(comparer({ a: TOUT, b: LECTURE }, { a: TOUT }, 'exact')).toEqual({ manquants: ['b'], enTrop: [], differents: [] });
    expect(comparer({ a: TOUT }, { a: ECRITURE }, 'exact')).toEqual({ manquants: [], enTrop: [], differents: ['a'] });
  });

  it('inclus : le voulu y figure, le reste ne compte pas', () => {
    expect(comparer({ d: LECTURE }, { p: TOUT, d: LECTURE }, 'inclus')).toBeNull();
    expect(comparer({ d: LECTURE }, { p: TOUT }, 'inclus')).toEqual({ manquants: ['d'], enTrop: [], differents: [] });
  });

  it('un nœud sans partage n’a rien', () => {
    expect(comparer({ a: TOUT }, null, 'exact')).toEqual({ manquants: ['a'], enTrop: [], differents: [] });
    expect(memePartage(null, {})).toBe(true);
  });

  it('nomme les droits', () => {
    expect([TOUT, ECRITURE, LECTURE].map(nomDesDroits)).toEqual(['tout', 'écriture', 'lecture']);
  });
});

describe('réparer un partage (0.42, lot 6)', () => {
  it('ajoute ce qui manque, rétablit les droits, garde ce qui est en trop', async () => {
    const { repare } = await import('@/lib/partages/comparer');
    const voulu = { a: TOUT, b: ECRITURE };
    const pose = { a: LECTURE, x: LECTURE };
    const ecart = comparer(voulu, pose, 'exact')!;
    expect(repare(voulu, pose, ecart)).toEqual({ a: TOUT, b: ECRITURE, x: LECTURE });
  });
});

describe('ce que l’auteur partage lui-même (0.42, lot 8)', () => {
  it('garde les entrées que le LMS n’a pas posées ; sans mémoire, aucune', async () => {
    const { partagesDeLAuteur } = await import('@/lib/lms/publications');
    const pose = { auteur: TOUT, classe: LECTURE, collegue: LECTURE };
    expect(partagesDeLAuteur(pose, { auteur: TOUT, classe: LECTURE })).toEqual({ collegue: LECTURE });
    expect(partagesDeLAuteur(pose, null)).toEqual({});
  });
});
