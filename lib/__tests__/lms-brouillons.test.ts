import { describe, expect, it } from 'vitest';
import { garderBrouillon, lireBrouillon, oublierBrouillon, texteAOuvrir, type Stockage } from '@/lib/lms/brouillons';

const memoire = (): Stockage & { m: Map<string, string> } => {
  const m = new Map<string, string>();
  return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
};

describe('le brouillon d’un document (0.32.5)', () => {
  it('se garde par compte et par document', () => {
    const s = memoire();
    garderBrouillon('Prof@x.ma', 'd1', 'a', s);
    expect(lireBrouillon('prof@x.ma', 'd1', s)).toBe('a');
    expect(lireBrouillon('autre@x.ma', 'd1', s)).toBeNull();
    oublierBrouillon('prof@x.ma', 'd1', s);
    expect(s.m.size).toBe(0);
  });

  it('s’ouvre s’il diffère de l’enregistré ; sinon il s’oublie', () => {
    const s = memoire();
    garderBrouillon('p', 'd', 'brouillon', s);
    expect(texteAOuvrir('p', 'd', 'enregistré', s)).toEqual({ texte: 'brouillon', modifie: true });
    garderBrouillon('p', 'd', 'enregistré', s);
    expect(texteAOuvrir('p', 'd', 'enregistré', s)).toEqual({ texte: 'enregistré', modifie: false });
    expect(s.m.size).toBe(0);
  });

  it('sans stockage, l’enregistré', () => {
    expect(texteAOuvrir('p', 'd', 'x', null)).toEqual({ texte: 'x', modifie: false });
  });
});
