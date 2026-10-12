import { describe, expect, it } from 'vitest';
import { publicDansLaModale } from '@/lib/lms/public-dans-la-modale';
import { publicRetenu } from '@/lib/lms/annonces';
import type { PublicPossible } from '@/components/lms/types';

const possible: PublicPossible = {
  classes: [{ id: 'mp1', nom: 'MP1' }, { id: 'mp2', nom: 'MP2' }],
  eleves: [
    { id: 'a', nom: 'A', classeIds: ['mp1'] },
    { id: 'b', nom: 'B', classeIds: ['mp1'] },
    { id: 'c', nom: 'C', classeIds: ['mp2'] },
    { id: 'd', nom: 'D', classeIds: ['mp2'] }
  ],
  matieres: [
    { id: 'maths', nom: 'Maths', professeurIds: ['p1', 'p2'] },
    { id: 'info', nom: 'Info', professeurIds: ['p2'] }
  ],
  professeurs: [{ id: 'p1', nom: 'P1' }, { id: 'p2', nom: 'P2' }]
};
const tri = (s: Set<string>) => [...s].sort();

describe('le public replacé dans la modale (0.34.3)', () => {
  it('une classe entière coche ses élèves ; un élève nommé, sa classe et lui seul', () => {
    const p = publicDansLaModale({ classes: ['mp1'], personnes: ['c'] }, possible);
    expect(tri(p.classes)).toEqual(['mp1', 'mp2']);
    expect(tri(p.eleves)).toEqual(['a', 'b', 'c']);
  });
  it('un professeur nommé coche les matières où il paraît', () => {
    const p = publicDansLaModale({ classes: [], personnes: ['p2'] }, possible);
    expect(tri(p.professeurs)).toEqual(['p2']);
    expect(tri(p.matieres)).toEqual(['info', 'maths']);
  });
  it('ce que la modale ne propose plus s’efface', () => {
    const p = publicDansLaModale({ classes: ['ancienne'], personnes: ['parti'] }, possible);
    expect(p.classes.size + p.eleves.size + p.professeurs.size).toBe(0);
  });
  it('rendu tel quel, le public se retient à l’identique', () => {
    const p = publicDansLaModale({ classes: ['mp1'], personnes: ['c', 'p1'] }, possible);
    const inscrits = new Map(possible.classes.map((c) => [c.id, possible.eleves.filter((e) => e.classeIds.includes(c.id)).map((e) => e.id)]));
    expect(publicRetenu([...p.classes], [...p.eleves], inscrits)).toEqual({ classes: ['mp1'], personnes: ['c'] });
  });
});
