import { describe, expect, it } from 'vitest';
import { feuilleDuConseil } from '@/lib/sis/export-releves';

/** **La grille du conseil en classeur** (27 nov. 2026). */
describe('feuilleDuConseil', () => {
  const enTete = [{ matiereId: 'maths', matiere: 'Mathématiques', coefficient: 9 }, { matiereId: 'cat', matiere: 'CAT', coefficient: 2 }];
  const ligne = {
    personneId: 'p1',
    eleve: 'Haytham ABDI',
    classe: 'MP*',
    matieres: [
      { matiereId: 'maths', moyenne: 16.92, rang: 2, rangDeClasse: 2 },
      { matiereId: 'cat', moyenne: null, rang: null, rangDeClasse: null, dispense: true }
    ],
    moyenneGenerale: 15.56,
    rangGeneral: 1,
    rangGeneralDeClasse: 1
  };
  const f = feuilleDuConseil('Conseil du T1 — MP*', enTete, [ligne], new Map([['p1', { code: 'INS-1', nom: 'ABDI', prenom: 'Haytham' }]]));
  const valeurs = (r: number) => f.data[r].map((c) => c?.value ?? null);

  it('ID, NOM, PRÉNOM séparés, la classe, puis chaque matière et la moyenne générale', () => {
    expect(valeurs(0)).toEqual(['ID', 'NOM', 'PRÉNOM', 'Classe', 'Mathématiques ×9', null, null, 'CAT ×2', null, null, 'Moyenne générale', null, null]);
    expect(valeurs(1).slice(4, 7)).toEqual(['Moy.', 'Rg cl.', 'Rg niv.']);
    expect(valeurs(2)).toEqual(['INS-1', 'ABDI', 'Haytham', 'MP*', 16.92, 2, 2, 'disp.', null, null, 15.56, 1, 1]);
  });

  it('une feuille au nom permis, en-têtes figés', () => {
    expect(f.sheet).toBe('Conseil du T1 — MPETOILE');
    expect(f.stickyRowsCount).toBe(2);
  });
});
