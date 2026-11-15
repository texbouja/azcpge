import { describe, expect, it } from 'vitest';
import { peutCorriger, peutFormer, peutRetirer, plafondRefuse, replier, type Qui } from '@/lib/lms/cohortes';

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

describe('replier une cohorte sur ses classes', () => {
  const classes = new Map([
    ['mp1', ['a', 'b', 'c']],
    ['mp2', ['d', 'e']],
    ['vide', []]
  ]);

  it('une classe entière cède la place à sa promotion ; le reste passe un à un', () => {
    expect(replier(new Set(['a', 'b', 'c', 'd', 'x']), classes)).toEqual({ classes: ['mp1'], restants: ['d', 'x'] });
  });

  it('une classe incomplète, ou vide, ne se replie pas', () => {
    expect(replier(new Set(['a', 'b']), classes)).toEqual({ classes: [], restants: ['a', 'b'] });
  });

  it('deux classes entières, aucun restant', () => {
    expect(replier(new Set(['a', 'b', 'c', 'd', 'e']), classes)).toEqual({ classes: ['mp1', 'mp2'], restants: [] });
  });
});

describe('le plafond dit par Stalwart', () => {
  it('se lit dans le refus, tel que mesuré le 27 sept.', () => {
    expect(plafondRefuse('Maximum number of shares per item exceeded (max: 32)')).toBe(32);
    expect(plafondRefuse('You are not allowed to modify this file node.')).toBeNull();
  });
});

describe('une activité formée par la direction (15 nov. 2026)', () => {
  const prof = { adresse: 'boujaida.sadik@mpstar.ma', personneId: 'p-boujaida', publier: true, tout: false };
  const direction = { adresse: 'sisadmin@mpstar.ma', personneId: null, publier: false, tout: true };
  const concentration = { creePar: 'boujaida.sadik@mpstar.ma', animateurs: ['p-boujaida'], droitAnimateurs: 'editer', parLaDirection: true };
  it('ni son encadrant ni son créateur professeur ne la corrigent ni ne la retirent', () => {
    expect(peutCorriger(concentration, prof)).toBe(false);
    expect(peutRetirer(concentration, prof)).toBe(false);
  });
  it('la direction la corrige et la retire', () => {
    expect(peutCorriger(concentration, direction)).toBe(true);
    expect(peutRetirer(concentration, direction)).toBe(true);
  });
  it('une activité d’un professeur reste à lui et à ses encadrants', () => {
    const sienne = { ...concentration, parLaDirection: false };
    expect(peutCorriger(sienne, prof)).toBe(true);
    expect(peutRetirer(sienne, prof)).toBe(true);
  });
});
