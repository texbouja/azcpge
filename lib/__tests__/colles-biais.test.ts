import { describe, expect, it } from 'vitest';
import { biaisDesColleurs, colleursRelies, noteAjustee, REDUCTION } from '@/lib/sis/colles-biais';
import { listeDeMatieres } from '@/lib/sis/configuration';

/** **Le biais des colleurs** (0.22.20) : mesuré sur des élèves communs, centré, réduit pour peu de notes. */
const note = (eleve: string, colleur: string, sur20: number) => ({ eleve, colleur, sur20 });

describe('biais des colleurs', () => {
  it('un colleur qui n’a eu que de bons élèves n’est pas pris pour généreux', () => {
    // A et B sont forts, C et D faibles ; X note juste, Y note 2 points de plus que X sur les mêmes élèves.
    const niveaux: Record<string, number> = { A: 16, B: 15, C: 9, D: 8 };
    const notes = [];
    for (let k = 0; k < 30; k++) {
      for (const e of ['A', 'B']) notes.push(note(e, 'X', niveaux[e]), note(e, 'Y', niveaux[e] + 2));
      for (const e of ['C', 'D']) notes.push(note(e, 'X', niveaux[e]), note(e, 'Z', niveaux[e]));
    }
    const b = biaisDesColleurs(notes);
    // Z n'a eu que des élèves faibles : sa moyenne brute est basse, son biais nul comme celui de X.
    expect(b.get('Y')!.mesure - b.get('X')!.mesure).toBeCloseTo(2, 5);
    expect(b.get('Z')!.mesure - b.get('X')!.mesure).toBeCloseTo(0, 5);
    // Centrés : la moyenne pondérée des biais est nulle.
    const total = [...b.values()].reduce((s, x) => s + x.mesure * x.notes, 0);
    expect(Math.abs(total)).toBeLessThan(0.5);
  });

  it('peu de notes : le biais se réduit de n / (n + 10)', () => {
    const notes = [note('A', 'X', 10), note('A', 'Y', 14), note('B', 'X', 10), note('B', 'Y', 14)];
    const y = biaisDesColleurs(notes).get('Y')!;
    expect(y.mesure).toBe(2);
    expect(y.biais).toBeCloseTo((2 * 2) / (2 + REDUCTION), 2);
  });

  it('sans élève commun, rien ne se mesure', () => {
    const notes = [note('A', 'X', 18), note('B', 'X', 17), note('C', 'Y', 8), note('D', 'Y', 9)];
    expect(colleursRelies(notes)).toEqual([['X'], ['Y']]);
    const b = biaisDesColleurs(notes);
    expect([b.get('X'), b.get('Y')].map((x) => [x!.biais, x!.mesurable])).toEqual([[0, false], [0, false]]);
  });

  it('la note ajustée ôte le biais et reste dans [0, 20]', () => {
    expect([noteAjustee(14, 1.5), noteAjustee(19.5, -1), noteAjustee(0.5, 1)]).toEqual([12.5, 20, 0]);
  });

  it('la liste des matières brutes se lit, triée, sans doublon', () => {
    expect(listeDeMatieres(' chimie,anglais, chimie ,')).toEqual(['anglais', 'chimie']);
    expect(listeDeMatieres(null)).toEqual([]);
  });
});
