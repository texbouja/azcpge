import { describe, expect, it } from 'vitest';
import { documentLu, pageLue } from '@/lib/lms/marque-pages';

describe('les marque-pages (0.37)', () => {
  it('la clé d’un document : `piece:<id>`, rien d’autre', () => {
    expect(documentLu('piece:4b2a-9_x')).toBe('piece:4b2a-9_x');
    expect(documentLu('piece:')).toBeNull();
    expect(documentLu('article:1')).toBeNull();
    expect(documentLu("piece:1' or 1=1")).toBeNull();
    expect(documentLu(42)).toBeNull();
  });
  it('une page de 1 à 10 000, entière', () => {
    expect(pageLue(12)).toBe(12);
    expect(pageLue('12')).toBe(12);
    expect([pageLue(0), pageLue(1.5), pageLue(10_001), pageLue('x'), pageLue(null)]).toEqual([null, null, null, null, null]);
  });
});
