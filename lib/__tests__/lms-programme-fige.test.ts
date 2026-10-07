import { describe, expect, it } from 'vitest';
import { programmeFige } from '@/lib/lms/programme-de-colle';

describe('programmeFige', () => {
  it('publié, il se fige le lundi de sa semaine', () => {
    expect(programmeFige('2026-10-12', '2026-10-11', true)).toBe(false);
    expect(programmeFige('2026-10-12', '2026-10-12', true)).toBe(true);
    expect(programmeFige('2026-10-05', '2026-10-12', true)).toBe(true);
  });

  it('jamais publié, il peut encore l’être', () => {
    expect(programmeFige('2026-10-05', '2026-10-07', false)).toBe(false);
  });
});
