/**
 * **Le classeur des résultats** — au Mur, une question à cases s'éclate en
 * ses choix sous son titre fusionné (Sadik, 19 nov. 2026 : la restauration) ;
 * un quiz garde une colonne par question.
 */
import { describe, expect, it } from 'vitest';
import { colonne, feuillesDesResultats, figerLesValeurs } from '@/lib/formulaires/export';
import type { ResultatsDuFormulaire } from '@/lib/formulaires/en-base';

const repas = ['Petit-déjeuner', 'Déjeuner', 'Dîner'];
const definition = { elements: [{ type: 'checkbox', name: 'lundi', title: 'Lundi 30 novembre', choices: repas }, { type: 'checkbox', name: 'mardi', title: 'Mardi 1 décembre', choices: repas }] };
const copie = (nom: string, donnees: Record<string, unknown>) => ({ personneId: nom, nom, donnees, note: null, soumiseLe: '2026-11-19T10:00:00Z' });
const r: ResultatsDuFormulaire = {
  attendus: 2,
  repondu: 2,
  copies: [copie('Ali', { lundi: ['Déjeuner', 'Dîner'], mardi: ['Petit-déjeuner'] }), copie('Sara', { lundi: ['Déjeuner'] })],
  questions: [],
};

describe('le classeur des résultats', () => {
  it('au Mur, « Détails » : un jour fusionné sur ses repas, un 1 par repas, une SOMME au pied', () => {
    const [details] = feuillesDesResultats({ nature: 'sondage', anonyme: false, definition }, r);
    const v = (l: number) => details.data[l].map((c) => (c ? c.value : null));
    expect(details.sheet).toBe('Détails');
    expect(details.data[0][0]).toMatchObject({ value: 'Répondant', rowSpan: 2 });
    expect(details.data[0][1]).toMatchObject({ value: 'Lundi 30 novembre', columnSpan: 3 });
    expect(v(1)).toEqual([null, ...repas, ...repas]);
    expect(v(2)).toEqual(['Ali', null, 1, 1, 1, null, null]);
    expect(v(3)).toEqual(['Sara', null, 1, null, null, null, null]);
    expect(v(4)).toEqual(['Total', 'SUM(B3:B4)', 'SUM(C3:C4)', 'SUM(D3:D4)', 'SUM(E3:E4)', 'SUM(F3:F4)', 'SUM(G3:G4)']);
    expect(details.data[4][1]).toMatchObject({ type: 'Formula' });
  });

  it('« Résumé » : une ligne par jour, chaque repas renvoie au total de « Détails »', () => {
    const [, resume] = feuillesDesResultats({ nature: 'sondage', anonyme: false, definition }, r);
    expect(resume.sheet).toBe('Résumé');
    expect(resume.data.map((l) => l.map((c) => (c ? c.value : null)))).toEqual([
      ['Question', ...repas],
      ['Lundi 30 novembre', "'Détails'!B5", "'Détails'!C5", "'Détails'!D5"],
      ['Mardi 1 décembre', "'Détails'!E5", "'Détails'!F5", "'Détails'!G5"],
    ]);
  });

  it('une question sans cases compte ses réponses ; anonyme, sans colonne de nom', () => {
    const avecRemarque = { elements: [...definition.elements, { type: 'comment', name: 'remarque', title: 'Remarque' }] };
    const [details, resume] = feuillesDesResultats({ nature: 'sondage', anonyme: true, definition: avecRemarque }, r);
    expect(details.data[4].map((c) => c?.value ?? null)).toEqual(['SUM(A3:A4)', 'SUM(B3:B4)', 'SUM(C3:C4)', 'SUM(D3:D4)', 'SUM(E3:E4)', 'SUM(F3:F4)', null]);
    expect(resume.data[0].map((c) => c?.value)).toEqual(['Question', ...repas, 'Réponses']);
    expect(resume.data[3].map((c) => c?.value ?? null)).toEqual(['Remarque', null, null, null, "COUNTA('Détails'!G3:G4)"]);
  });

  it('sans copie, des totaux à zéro', () => {
    const [details, resume] = feuillesDesResultats({ nature: 'sondage', anonyme: false, definition }, { ...r, copies: [] });
    expect(details.data[2].map((c) => c?.value ?? null)).toEqual(['Total', 0, 0, 0, 0, 0, 0]);
    expect(resume.data[1][1]?.value).toBe("'Détails'!B3");
  });

  it('un quiz garde une colonne par question, sous les mêmes noms de feuilles', () => {
    const feuilles = feuillesDesResultats({ nature: 'quiz', anonyme: false, definition }, r);
    expect(feuilles.map((f) => f.sheet)).toEqual(['Points', 'Détails', 'Résumé']);
    const details = feuilles[1];
    expect(details.data[0].map((c) => c?.value)).toEqual(['Répondant', 'Lundi 30 novembre', 'Mardi 1 décembre', 'Note /20']);
    expect(details.data[1][1]?.value).toBe('Déjeuner, Dîner');
  });

  it('nomme les colonnes au-delà de Z', () => {
    expect([0, 25, 26, 51, 52, 701, 702].map(colonne)).toEqual(['A', 'Z', 'AA', 'AZ', 'BA', 'ZZ', 'AAA']);
  });
});

describe('les valeurs des formules, gardées dans le fichier', () => {
  it('glisse le résultat connu dans chaque formule, et demande le recalcul à l’ouverture', async () => {
    const fflate = await import('fflate');
    const writeExcelFile = (await import('write-excel-file/node')).default;
    const feuilles = feuillesDesResultats({ nature: 'sondage', anonyme: false, definition }, r);
    const octets = figerLesValeurs(new Uint8Array(await writeExcelFile(feuilles as never).toBuffer()), feuilles, fflate);
    const fichiers = fflate.unzipSync(octets);
    const details = fflate.strFromU8(fichiers['xl/worksheets/sheet1.xml']);
    const resume = fflate.strFromU8(fichiers['xl/worksheets/sheet2.xml']);
    expect(details).toMatch(/<c r="C5"[^>]*><f>SUM\(C3:C4\)<\/f><v>2<\/v><\/c>/);
    expect(details).toMatch(/<c r="B5"[^>]*><f>SUM\(B3:B4\)<\/f><v>0<\/v><\/c>/);
    expect(resume).toMatch(/<c r="C2"[^>]*><f>'Détails'!C5<\/f><v>2<\/v><\/c>/);
    expect(fflate.strFromU8(fichiers['xl/workbook.xml'])).toContain('<calcPr fullCalcOnLoad="1"/>');
  });
});
