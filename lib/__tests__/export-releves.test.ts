import { describe, expect, it } from 'vitest';
import writeExcelFile from 'write-excel-file/node';
import readExcelFile from 'read-excel-file/node';
import { feuillesParEleve, feuillesParMatiere, nomDeFeuille } from '@/lib/sis/export-releves';
import type { GrilleRangee } from '@/lib/sis/releve-par-matiere';
import { nomDuFichierExporte } from '@/lib/sis/nom-d-export';

describe('nomDeFeuille', () => {
  it('écrit MP* MPETOILE, ôte ce qu’Excel refuse, coupe à 31 et numérote les doublons', () => {
    const pris = new Set<string>();
    expect(nomDeFeuille('MP* Mathématiques', pris)).toBe('MPETOILE Mathématiques');
    expect(nomDeFeuille('A/B:C?[D]', pris)).toBe('A B C D');
    expect(nomDeFeuille('MPSI1 Culture arabe et traduction', pris)).toBe('MPSI1 Culture arabe et traducti');
    expect(nomDeFeuille('MPSI1 Culture arabe et traduction bis', pris)).toBe('MPSI1 Culture arabe et trad (2)');
  });
});

const grille: GrilleRangee = {
  classeId: 'c1',
  classe: 'MP*',
  niveau: 'MP',
  matiereId: 'maths',
  matiere: 'Mathématiques',
  devoirs: [
    { id: 'd1', libelle: 'DS Maths 1', jour: '2026-09-12', trimestre: 1, coefficient: '1', sansEchelle: false },
    { id: 'd2', libelle: 'DS Maths 2', jour: '2026-10-10', trimestre: 1, coefficient: '2', sansEchelle: false },
    { id: 'd3', libelle: 'DS Maths 3', jour: '2027-01-16', trimestre: 2, coefficient: '1', sansEchelle: false }
  ],
  eleves: [
    { personneId: 'a', eleve: 'ADIB Sami', notes: { d1: 10, d2: 16, d3: 12 } },
    { personneId: 'b', eleve: 'ABDI Haytham', notes: { d1: 14, d2: null, d3: null }, absents: ['d2'] }
  ],
  rangs: { '': { a: { classe: [1, 2], niveau: [3, 80] }, b: { classe: [2, 2], niveau: [40, 80] } }, '1': { a: { classe: [1, 2], niveau: [2, 80] } } }
};

describe('feuillesParMatiere', () => {
  it('une feuille par grille : devoirs, absence, moyenne pondérée, rangs', async () => {
    const [f] = feuillesParMatiere([grille]);
    expect(f.sheet).toBe('MPETOILE Mathématiques');
    const relu = (await readExcelFile(await writeExcelFile([f] as never).toBuffer()))[0].data;
    expect(relu[0]).toEqual(['Élève', 'DS Maths 1', 'DS Maths 2', 'DS Maths 3', 'Moyenne', 'Rang', null]);
    expect(relu[1]).toEqual([null, '12/09 · coef. 1', '10/10 · coef. 2', '16/01 · coef. 1', null, 'Classe', 'MP']);
    expect(relu[2]).toEqual(['ADIB Sami', 10, 16, 12, 13.5, 1, 3]);
    expect(relu[3]).toEqual(['ABDI Haytham', 14, 'abs', null, 14, 2, 40]);
  });

  it('le trimestre réduit aux devoirs du trimestre, et ses rangs', async () => {
    const [f] = feuillesParMatiere([grille], { trimestre: 1 });
    const relu = (await readExcelFile(await writeExcelFile([f] as never).toBuffer()))[0].data;
    expect(relu[0]).toEqual(['Élève', 'DS Maths 1', 'DS Maths 2', 'Moyenne', 'Rang', null]);
    expect(relu[2]).toEqual(['ADIB Sami', 10, 16, 14, 1, 2]);
  });
});

describe('feuillesParEleve', () => {
  it('une feuille par classe : par matière, moyenne et rangs ; puis la moyenne générale pondérée', async () => {
    const [f] = feuillesParEleve([
      {
        classe: 'MP*',
        niveau: 'MP',
        ponderation: { id: 'ccmp', coefficients: { maths: 3, physique: 1 } },
        fiches: [
          {
            personneId: 'a',
            eleve: 'ADIB Sami',
            matieres: [
              { matiereId: 'physique', matiere: 'Physique', moyenne: 8, rang: { classe: [2, 2], niveau: [50, 80] } },
              { matiereId: 'maths', matiere: 'Mathématiques', moyenne: 16, rang: { classe: [1, 2], niveau: [3, 80] } }
            ],
            rangs: { ccmp: { classe: [1, 2], niveau: [4, 80] }, '': { classe: [2, 2], niveau: [20, 80] } }
          }
        ]
      }
    ]);
    expect(f.sheet).toBe('MPETOILE');
    const relu = (await readExcelFile(await writeExcelFile([f] as never).toBuffer()))[0].data;
    expect(relu[0]).toEqual(['Élève', 'Mathématiques', null, null, 'Physique', null, null, 'Moyenne générale', null, null]);
    expect(relu[1]).toEqual([null, 'Moyenne', 'Classe', 'MP', 'Moyenne', 'Classe', 'MP', 'Moyenne', 'Classe', 'MP']);
    expect(relu[2]).toEqual(['ADIB Sami', 16, 1, 3, 8, 2, 50, 14, 1, 4]);
  });
});


describe('nomDuFichierExporte', () => {
  it('<type>_<classe>_<matière>_<trimestre>_<année>, MP* en mpetoile, sans accents', () => {
    expect(nomDuFichierExporte({ type: 'ecrit', classes: ['MP*'], matieres: ['Mathématiques'], trimestres: [1], annee: '2026-2027' })).toBe('ecrit_mpetoile_mathematiques_t1_2026.xlsx');
  });
  it('une partie tombe quand l’export en couvre plusieurs, ou aucune', () => {
    expect(nomDuFichierExporte({ type: 'ecrit', classes: ['MP1', 'MP2'], matieres: ['Physique'], trimestres: [], annee: '2026-2027' })).toBe('ecrit_physique_2026.xlsx');
    expect(nomDuFichierExporte({ type: 'colles', classes: ['MPSI3'], matieres: ['Culture arabe et traduction', 'Anglais'], trimestres: [2], annee: '2026-2027' })).toBe('colles_mpsi3_t2_2026.xlsx');
    expect(nomDuFichierExporte({ type: 'ecrit', classes: ['MPSI1', 'MPSI1'], matieres: ['Culture arabe et traduction'], trimestres: [1, 2], annee: '2026-2027' })).toBe('ecrit_mpsi1_culture-arabe-et-traduction_2026.xlsx');
  });
});
