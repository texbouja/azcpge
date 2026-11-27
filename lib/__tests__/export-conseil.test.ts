import { describe, expect, it } from 'vitest';
import { classeurDuConseil, lettre, poserLaListe } from '@/lib/sis/export-conseil';

/** **Le classeur du conseil, qui change de grille lui-même** (27 nov. 2026). */
describe('classeurDuConseil', () => {
  const matieres = [{ matiereId: 'maths', matiere: 'Mathématiques' }, { matiereId: 'cat', matiere: 'CAT' }];
  const grilles = [
    { libelle: 'CCMP', coefficients: new Map([['maths', 9]]) },
    { libelle: 'X', coefficients: new Map([['maths', 6], ['cat', 2]]) },
  ];
  const lignes = [
    { personneId: 'a', eleve: 'Haytham ABDI', classe: 'MP*', matieres: [{ matiereId: 'maths', moyenne: 16, rang: 1, rangDeClasse: 1 }, { matiereId: 'cat', moyenne: null, rang: null, rangDeClasse: null, dispense: true }] },
    { personneId: 'b', eleve: 'Sami ADIB', classe: 'MP*', matieres: [{ matiereId: 'maths', moyenne: 12, rang: 2, rangDeClasse: 2 }, { matiereId: 'cat', moyenne: 14, rang: 1, rangDeClasse: 1 }] },
  ];
  const { feuilles, liste } = classeurDuConseil('Conseil du T1 — MP', matieres, grilles, 'CCMP', lignes, new Map([['a', { code: 'INS-1', nom: 'ABDI', prenom: 'Haytham' }]]));
  const [principale, lesGrilles] = feuilles;

  it('la grille choisie en tête, les coefficients lus dans Grilles', () => {
    expect(principale.data[0][3]).toMatchObject({ value: 'CCMP' });
    const coef = principale.data[3][4]!;
    expect(coef.type).toBe('Formula');
    expect(String(coef.value)).toContain('MATCH("Mathématiques",Grilles!$A$2:$A$3,0),MATCH($D$1,Grilles!$B$1:$C$1,0)');
    expect(coef.cache).toBe(9);
    expect(principale.data[3][7]!.cache).toBe(0);
    expect(liste).toBe('Grilles!$B$1:$C$1');
    expect(lesGrilles.data.map((r) => r.map((c) => c?.value ?? null))).toEqual([['Matière', 'CCMP', 'X'], ['Mathématiques', 9, 6], ['CAT', null, 2]]);
  });

  it('la moyenne générale et ses rangs en formules, avec leur valeur sous la grille du conseil', () => {
    const [mg, rc, rn] = principale.data[4].slice(10, 13);
    expect(mg!.type).toBe('Formula');
    expect(String(mg!.value)).toBe('IF(OR(SUMPRODUCT(($E$4:$J$4>0)*(LEN(E5:J5)=0))>0,SUMPRODUCT($E$4:$J$4*ISNUMBER(E5:J5))=0),"",ROUND(SUMPRODUCT($E$4:$J$4,E5:J5)/SUMPRODUCT($E$4:$J$4*ISNUMBER(E5:J5)),2))');
    expect(mg!.cache).toBe(16);
    expect(String(rn!.value)).toBe('IF(K5="","",RANK(K5,$K$5:$K$6))');
    expect(String(rc!.value)).toBe('IF(K5="","",1+COUNTIFS($D$5:$D$6,$D5,$K$5:$K$6,">"&K5))');
    expect([rc!.cache, rn!.cache]).toEqual([1, 1]);
    expect(principale.data[4].slice(0, 4).map((c) => c?.value ?? null)).toEqual(['INS-1', 'ABDI', 'Haytham', 'MP*']);
    expect(principale.data[4][7]).toMatchObject({ value: 'disp.' });
  });

  it('les lettres des colonnes ; la liste se glisse avant les marges', () => {
    expect([lettre(0), lettre(25), lettre(26), lettre(27)]).toEqual(['A', 'Z', 'AA', 'AB']);
    const xml = '<worksheet><sheetData></sheetData><mergeCells count="1"/><pageMargins/></worksheet>';
    expect(poserLaListe(xml, 'D1', 'Grilles!$B$1:$C$1')).toBe(
      '<worksheet><sheetData></sheetData><mergeCells count="1"/><dataValidations count="1"><dataValidation type="list" allowBlank="0" showInputMessage="1" showErrorMessage="1" sqref="D1"><formula1>Grilles!$B$1:$C$1</formula1></dataValidation></dataValidations><pageMargins/></worksheet>'
    );
  });
});
