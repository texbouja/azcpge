import { describe, expect, it } from 'vitest';
import { peutCorriger, peutFormer, peutRetirer, type Qui } from '@/lib/lms/cohortes';

const prof: Qui = { adresse: 'Prof@mpstar.ma', personneId: 'p1', publier: true, tout: false };
const collegue: Qui = { adresse: 'collegue@mpstar.ma', personneId: 'p2', publier: true, tout: false };
const direction: Qui = { adresse: 'direction@mpstar.ma', personneId: null, publier: false, tout: true };
const eleve: Qui = { adresse: 'eleve@mpstar.ma', personneId: 'e1', publier: false, tout: false };
const cohorte = { creePar: 'prof@mpstar.ma', animateurs: ['p2'], droitAnimateurs: 'editer' };

describe('les cohortes des professeurs', () => {
  it('forme : qui publie, et la direction ; pas un élève', () => {
    expect([prof, direction, eleve].map(peutFormer)).toEqual([true, true, false]);
  });

  it('corrige : le créateur, la direction, un encadrant qui a editer', () => {
    expect(peutCorriger(cohorte, prof)).toBe(true);
    expect(peutCorriger(cohorte, direction)).toBe(true);
    expect(peutCorriger(cohorte, collegue)).toBe(true);
    expect(peutCorriger({ ...cohorte, droitAnimateurs: 'lire' }, collegue)).toBe(false);
    expect(peutCorriger({ ...cohorte, animateurs: [] }, collegue)).toBe(false);
    expect(peutCorriger(cohorte, eleve)).toBe(false);
  });

  it('retire : le créateur et la direction seulement', () => {
    expect([prof, direction, collegue].map((q) => peutRetirer(cohorte, q))).toEqual([true, true, false]);
  });
});
