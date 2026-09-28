import { describe, expect, it, vi } from 'vitest';

vi.mock('@/db/client', () => ({ baseSis: vi.fn() }));

import { arbreDe, enLecture } from '@/lib/lms/archives';
import { LECTURE, TOUT, ECRITURE } from '@/lib/lms/fichiers';

describe('le partage d’une archive', () => {
  it('chaque destinataire passe en lecture, auteur compris', () => {
    expect(enLecture({ auteur: TOUT, collegue: ECRITURE, eleve: LECTURE })).toEqual({ auteur: LECTURE, collegue: LECTURE, eleve: LECTURE });
  });

  it('le dossier et tout ce qu’il contient, rien d’autre', () => {
    const noeuds = [
      { id: 'cat', parentId: null },
      { id: 'pub', parentId: 'cat' },
      { id: 'piece', parentId: 'pub' },
      { id: 'sous', parentId: 'pub' },
      { id: 'profond', parentId: 'sous' },
      { id: 'voisine', parentId: 'cat' }
    ];
    expect(arbreDe(noeuds, 'pub').sort()).toEqual(['piece', 'profond', 'pub', 'sous']);
  });
});
