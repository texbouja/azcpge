import { describe, expect, it } from 'vitest';
import { identifiantDeNature } from '@/lib/lms/natures';

describe('l’identifiant d’une nature (0.20.3)', () => {
  it('se tire du nom, sans accent ; libre parmi ceux pris', () => {
    expect(identifiantDeNature('Sujets de synthèse', new Set())).toBe('sujets-de-synthese');
    expect(identifiantDeNature('Atelier', new Set(['atelier']))).toBe('atelier-2');
    expect(identifiantDeNature('  !! ', new Set())).toBe('nature');
  });
});
