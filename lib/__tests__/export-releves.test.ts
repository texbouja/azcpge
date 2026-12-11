import { describe, expect, it } from 'vitest';
import writeExcelFile from 'write-excel-file/node';
import readExcelFile from 'read-excel-file/node';
import { type CarteDAppreciations, feuilleDAppreciationsDuDevoir, feuillesDAppreciations, feuillesDeColles, feuillesParEleve, feuillesParMatiere, nomDeFeuille } from '@/lib/sis/export-releves';
import { tableauDeColles } from '@/lib/sis/tableau-de-colles';
import type { GrilleRangee } from '@/lib/sis/releve-par-matiere';
import { nomDuFichierExporte } from '@/lib/sis/nom-d-export';

// Les premières colonnes : ID (code d'inscription), NOM, PRÉNOM (Sadik, 20 nov. 2026).
const identites = new Map([['a', { code: 'I2026-014', nom: 'ADIB', prenom: 'Sami' }]]);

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
    const [f] = feuillesParMatiere([grille], { identites });
    expect(f.sheet).toBe('MPETOILE Mathématiques');
    expect(f.stickyColumnsCount).toBe(3);
    const relu = (await readExcelFile(await writeExcelFile([f] as never).toBuffer()))[0].data;
    expect(relu[0]).toEqual(['ID', 'NOM', 'PRÉNOM', 'DS 1', 'DS 2', 'DS 3', 'Moyenne', 'Rang', null]);
    expect(relu[1]).toEqual([null, null, null, '12/09 · coef. 1', '10/10 · coef. 2', '16/01 · coef. 1', null, 'Classe', 'MP']);
    expect(relu[2]).toEqual(['I2026-014', 'ADIB', 'Sami', 10, 16, 12, 13.5, 1, 3]);
    // Inconnu des identités : son nom affiché tient lieu de nom.
    expect(relu[3]).toEqual([null, 'ABDI Haytham', null, 14, 'abs', null, 14, 2, 40]);
  });

  it('le trimestre réduit aux devoirs du trimestre, et ses rangs', async () => {
    const [f] = feuillesParMatiere([grille], { trimestre: 1, identites });
    const relu = (await readExcelFile(await writeExcelFile([f] as never).toBuffer()))[0].data;
    expect(relu[0]).toEqual(['ID', 'NOM', 'PRÉNOM', 'DS 1', 'DS 2', 'Moyenne', 'Rang', null]);
    expect(relu[2]).toEqual(['I2026-014', 'ADIB', 'Sami', 10, 16, 14, 1, 2]);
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
    ], identites);
    expect(f.sheet).toBe('MPETOILE');
    const relu = (await readExcelFile(await writeExcelFile([f] as never).toBuffer()))[0].data;
    expect(relu[0]).toEqual(['ID', 'NOM', 'PRÉNOM', 'Mathématiques', null, null, 'Physique', null, null, 'Moyenne générale', null, null]);
    expect(relu[1]).toEqual([null, null, null, 'Moyenne', 'Classe', 'MP', 'Moyenne', 'Classe', 'MP', 'Moyenne', 'Classe', 'MP']);
    expect(relu[2]).toEqual(['I2026-014', 'ADIB', 'Sami', 16, 1, 3, 8, 2, 50, 14, 1, 4]);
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

describe('feuillesDeColles', () => {
  it('une feuille par classe et matière : les semaines, les notes, abs, deux colles d’une semaine, la moyenne', async () => {
    const colle = (id: string, jour: string, note: number | null, absent = false) => ({ id, jour, colleur: 'X', colleurNom: 'X', colleurId: null, seanceId: id, absent, note, bareme: 20, observations: null });
    const tableau = tableauDeColles(
      {
        id: 'c',
        nom: 'MP*',
        matieres: [{ id: 'maths', nom: 'Mathématiques' }],
        semaines: ['2026-09-07', '2026-09-14', '2026-09-21'],
        eleves: [
          { personneId: 'a', eleve: 'ADIB Sami', matieres: [{ matiereId: 'maths', matiere: 'Mathématiques', moyenne: null, colles: [colle('1', '2026-09-08', 14), colle('2', '2026-09-22', 12), colle('3', '2026-09-24', null, true)] }] }
        ]
      },
      'maths',
      null,
      '2026-09-30'
    );
    const [f] = feuillesDeColles([{ classe: 'MP*', matiere: 'Mathématiques', tableau }], identites);
    expect(f.sheet).toBe('MPETOILE Mathématiques');
    const relu = (await readExcelFile(await writeExcelFile([f] as never).toBuffer()))[0].data;
    expect(relu[0]).toEqual(['ID', 'NOM', 'PRÉNOM', 'S1', 'S2', 'S3', 'Moyenne']);
    expect(relu[1]).toEqual([null, null, null, '07/09', '14/09', '21/09', null]);
    expect(relu[2].slice(0, 3)).toEqual(['I2026-014', 'ADIB', 'Sami']);
    expect(relu[2][3]).toBe(14);
    expect(relu[2][4]).toBeNull();
    expect(relu[2][5]).toBe('12 / abs');
  });
});

describe('feuillesDAppreciations', () => {
  const carte: CarteDAppreciations = {
    classe: 'MP*',
    matiere: 'Physique',
    devoirs: [
      { id: 'd2', jour: '2026-10-10', trimestre: 1 },
      { id: 'd1', jour: '2026-09-12', trimestre: 1 },
      { id: 'c', jour: '2026-12-01', trimestre: 1, source: 'colles' },
      { id: 'd3', jour: '2027-01-16', trimestre: 2 }
    ],
    eleves: [
      { personneId: 'a', eleve: 'ADIB Sami', notes: { d1: 10, d2: 16, c: 12 }, absents: [], parTrimestre: { '1': { moyenne: 13, rang: 1 } }, textes: { '1': 'Bon trimestre.' } },
      { personneId: 'b', eleve: 'ABDI Haytham', notes: { d1: 14 }, absents: ['d2'], parTrimestre: { '1': { moyenne: 14, rang: null } }, textes: {} }
    ]
  };

  it('une feuille par carte : les devoirs du trimestre, la moyenne, le rang, l’appréciation', async () => {
    const [f] = feuillesDAppreciations([carte], 1, identites);
    expect(f.sheet).toBe('MPETOILE Physique');
    const relu = (await readExcelFile(await writeExcelFile([f] as never).toBuffer()))[0].data;
    expect(relu[0]).toEqual(['ID', 'NOM', 'PRÉNOM', 'DS 1', 'DS 2', 'Colle', 'Moyenne', 'Rang', 'Appréciation']);
    expect(relu[1]).toEqual([null, null, null, '12/09', '10/10', null, null, null, null]);
    expect(relu[2]).toEqual(['I2026-014', 'ADIB', 'Sami', 10, 16, 12, 13, 1, 'Bon trimestre.']);
    expect(relu[3]).toEqual([null, 'ABDI Haytham', null, 14, 'abs', null, 14, null, null]);
  });

  it('sur un devoir : classe, note sur 20, rang, appréciation', async () => {
    const f = feuilleDAppreciationsDuDevoir({ libelle: 'DS Physique 2', matiere: 'Physique' }, [
      { personneId: 'a', eleve: 'ADIB Sami', classe: 'MP*', absent: false, sur20: 15.5, rang: 2, texte: 'Soigné.' },
      { personneId: 'b', eleve: 'ABDI Haytham', classe: 'MP*', absent: true, sur20: null, rang: null, texte: '' }
    ], identites);
    const relu = (await readExcelFile(await writeExcelFile([f] as never).toBuffer()))[0].data;
    expect(relu[0]).toEqual(['ID', 'NOM', 'PRÉNOM', 'Classe', 'Note /20', 'Rang', 'Appréciation']);
    expect(relu[1]).toEqual(['I2026-014', 'ADIB', 'Sami', 'MP*', 15.5, 2, 'Soigné.']);
    expect(relu[2]).toEqual([null, 'ABDI Haytham', null, 'MP*', 'abs', null, null]);
  });

  it('nomme le fichier appreciations_<classe>_<matière>_t<n>_<année>', () => {
    expect(nomDuFichierExporte({ type: 'appreciations', classes: ['MP*'], matieres: ['Physique'], trimestres: [1], annee: '2026-2027' })).toBe('appreciations_mpetoile_physique_t1_2026.xlsx');
  });
});
