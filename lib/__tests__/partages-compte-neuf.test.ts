import { describe, expect, it, vi } from 'vitest';

vi.mock('@/db/client', () => ({ baseSis: vi.fn() }));

import { membresDe, sans } from '@/lib/partages/compte-neuf';

describe('faire voir un compte aux membres d’un groupe (0.42, lot 10.2)', () => {
  it('trouve les membres du groupe', () => {
    const comptes: Array<{ id: string; memberGroupIds?: Record<string, boolean> }> = [
      { id: 'a', memberGroupIds: { g: true, h: true } },
      { id: 'b', memberGroupIds: { h: true } },
      { id: 'c' }
    ];
    expect(membresDe(comptes, 'g').map((c) => c.id)).toEqual(['a']);
    expect(membresDe(comptes, 'h').map((c) => c.id)).toEqual(['a', 'b']);
  });

  it('retire un groupe et garde les autres', () => {
    expect(sans({ g: true, h: true }, 'g')).toEqual({ h: true });
  });
});
