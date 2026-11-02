import { describe, expect, it, vi } from 'vitest';

vi.mock('@/db/client', () => ({ baseSis: vi.fn() }));
vi.mock('@/lib/stalwart/credentials', () => ({ getStalwartCredentials: vi.fn() }));

import { adresseeAuxEleves, groupesEnLecture, refusDeLEspace } from '@/lib/lms/publications';

// 0.20.4 : Fichiers lit ce que le LMS permet. La direction lit une
// publication avec ses élèves ; jamais un espace entre professeurs, ni ce qui
// n'est adressé qu'à des personnes (0.20, § 8).

describe('les groupes qui lisent une publication visible', () => {
  it('ses promotions et la direction, quand elle est adressée à une classe', () => {
    expect(groupesEnLecture(null, ['mp1-2026', 'mp2-2026'], 2, 0)).toEqual(['mp1-2026', 'mp2-2026', 'direction']);
  });

  it('la direction aussi pour une cohorte', () => {
    expect(groupesEnLecture(null, [], 0, 1)).toEqual(['direction']);
  });

  it('aucun groupe pour un espace commun, même s’il visait des classes', () => {
    expect(groupesEnLecture('maths-mp', ['mp1-2026'], 1, 0)).toEqual([]);
    expect(adresseeAuxEleves('maths-mp', 1, 0)).toBe(false);
  });

  it('aucun groupe pour une publication adressée à des personnes seules', () => {
    expect(groupesEnLecture(null, [], 0, 0)).toEqual([]);
  });

  it('fermée à la direction (0.20.7) : ses promotions seules', () => {
    expect(groupesEnLecture(null, ['mp1-2026'], 1, 0, false)).toEqual(['mp1-2026']);
    expect(groupesEnLecture(null, [], 0, 1, false)).toEqual([]);
  });
});

describe('ce qu’un espace commun refuse', () => {
  it('ni classe, ni cohorte, ni courrier aux élèves', () => {
    expect(refusDeLEspace(2, 0, false)).toEqual(['classeIds']);
    expect(refusDeLEspace(0, 1, true)).toEqual(['cohorteIds', 'prevenir']);
  });

  it('rien quand la publication reste entre professeurs', () => {
    expect(refusDeLEspace(0, 0, false)).toEqual([]);
  });
});
