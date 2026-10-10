import { describe, expect, it, vi } from 'vitest';
import { creerSource } from '@/lib/lms/source-de-texte';

describe('creerSource', () => {
  it('prévient ses abonnés quand le texte change, pas quand il reste', () => {
    const s = creerSource('a');
    const suivre = vi.fn();
    const fin = s.abonner(suivre);
    s.ecrire('a');
    s.ecrire('ab');
    expect(suivre).toHaveBeenCalledTimes(1);
    expect(s.lire()).toBe('ab');
    fin();
    s.ecrire('abc');
    expect(suivre).toHaveBeenCalledTimes(1);
  });

  it('ne calcule un texte différé qu’à la lecture, une fois', () => {
    const s = creerSource();
    const calcul = vi.fn(() => 'riche');
    s.differer(calcul);
    s.differer(calcul);
    expect(calcul).not.toHaveBeenCalled();
    expect(s.lire()).toBe('riche');
    expect(s.lire()).toBe('riche');
    expect(calcul).toHaveBeenCalledTimes(1);
  });
});
