import { describe, expect, it, vi } from 'vitest';

vi.mock('@/db/client', () => ({ baseSis: vi.fn() }));
vi.mock('@/lib/stalwart/credentials', () => ({ getStalwartCredentials: vi.fn() }));

import { estASoi, type Files } from '@/lib/lms/contenu';

const f: Files = { compte: 'moi', noeuds: [], comptes: new Map([['prof', 'prof@x']]), racine: 'r' };

describe('estASoi — seul le propriétaire écrit (12 oct.)', () => {
  it('un nœud de son compte s’écrit', () => {
    expect(estASoi(f, 'n1')).toBe(true);
  });
  it('un nœud partagé, en lecture comme en écriture, ne s’écrit pas', () => {
    expect(estASoi(f, 'prof:n1')).toBe(false);
  });
});
