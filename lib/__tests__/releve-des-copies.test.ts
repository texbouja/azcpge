import { describe, expect, it } from 'vitest';
import { copieDuReleve, feuilleDuReleve, nomDuReleve, pointsSaisis } from '@/lib/lms/releve-des-copies';

const copie = (id: string, nom: string, classe: string | null, rectifications: Record<string, number> = {}) =>
  copieDuReleve({
    id,
    identifiant: `I${id}`,
    nom,
    prenom: 'A',
    classe,
    points: [
      { question: 'E1', points: 1.5, bareme: 2 },
      { question: 'P1', points: 0, bareme: 3 }
    ],
    rectifications,
    aVerifier: []
  });

describe('le relevé des copies corrigées', () => {
  it('retient la proposition, sauf là où le correcteur a reporté', () => {
    const c = copie('1', 'B', 'MP1', { P1: 2.25 });
    expect(c.proposee).toBe(1.5);
    expect(c.retenue).toBe(3.75);
    expect(c.bareme).toBe(5);
    expect(c.questions.map((q) => q.rectifiee)).toEqual([null, 2.25]);
  });

  it('lit une saisie au quart de point, dans le barème de la question', () => {
    expect(pointsSaisis('', 3)).toBeNull();
    expect(pointsSaisis('2,5', 3)).toBe(2.5);
    expect(pointsSaisis('0', 3)).toBe(0);
    expect(pointsSaisis('3.5', 3)).toBeUndefined();
    expect(pointsSaisis('1.3', 3)).toBeUndefined();
    expect(pointsSaisis('-1', 3)).toBeUndefined();
    expect(pointsSaisis('x', 3)).toBeUndefined();
  });

  it('livre l’ID, le devoir et la note, rangés par classe puis par nom', () => {
    const f = feuilleDuReleve('DS 6', [copie('1', 'Z', 'MP1'), copie('2', 'Y', 'MP*', { E1: 2 }), copie('3', 'A', 'MP1')]);
    expect(f.sheet).toBe('DS 6');
    expect(f.data[0].map((c) => c.value)).toEqual(['ID', 'NOM', 'PRÉNOM', 'Classe', 'Devoir', 'Note', 'Barème']);
    expect(f.data.slice(1).map((l) => l.map((c) => c.value))).toEqual([
      ['I2', 'Y', 'A', 'MP*', 'DS 6', 2, 5],
      ['I3', 'A', 'A', 'MP1', 'DS 6', 1.5, 5],
      ['I1', 'Z', 'A', 'MP1', 'DS 6', 1.5, 5]
    ]);
  });

  it('nomme le fichier du devoir et du correcteur', () => {
    expect(nomDuReleve('DS 6', 'BOUJAIDA')).toBe('ds-6_boujaida.xlsx');
  });
});

describe('le nom d’un scan déposé', async () => {
  const { nomDuScan } = await import('@/lib/lms/copies-corrigees');
  it('garde un PDF, refuse le reste et ce qui se confondrait avec une copie corrigée', () => {
    expect(nomDuScan(' Scan 23 déc.pdf ')).toBe('Scan 23 déc.pdf');
    expect(nomDuScan('dossier/elazhari.PDF')).toBe('dossier elazhari.PDF');
    expect(nomDuScan('copie.jpg')).toBeNull();
    expect(nomDuScan('elazhari_corrige.pdf')).toBeNull();
  });
});
