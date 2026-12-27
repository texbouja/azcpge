import { describe, expect, it } from 'vitest';
import { copieDuReleve, feuilleDuReleve, nomDuReleve, notesDuDevoir, pointsSaisis } from '@/lib/lms/releve-des-copies';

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

  it('livre la matière en titre, puis code, nom, classe, devoir, correcteur et note sur 20, rangés par nom', () => {
    const ligne = (nom: string, prenom: string, note: number | null) => ({ identifiant: `I${nom}`, nom, prenom, classe: 'MP1', correcteur: 'HAMANI', note });
    const f = feuilleDuReleve('Mathématiques', 'DS 6', [ligne('Z', 'A', 12.5), ligne('B', 'C', null), ligne('B', 'A', 8)]);
    expect(f.sheet).toBe('DS 6');
    expect(f.data[0][0]?.value).toBe('Mathématiques');
    expect(f.data[2].map((c) => c?.value)).toEqual(['CODE INSCRIPTION', 'NOM', 'PRENOM', 'Classe', 'DEVOIR', 'CORRECTEUR', 'NOTE']);
    expect(f.data.slice(3).map((l) => l.map((c) => c?.value ?? null))).toEqual([
      ['IB', 'B', 'A', 'MP1', 'DS 6', 'HAMANI', 8],
      ['IB', 'B', 'C', 'MP1', 'DS 6', 'HAMANI', null],
      ['IZ', 'Z', 'A', 'MP1', 'DS 6', 'HAMANI', 12.5]
    ]);
  });

  it('nomme le fichier du devoir', () => {
    expect(nomDuReleve('DS 6')).toBe('ds-6.xlsx');
  });

  it('ramène au barème posé, ou à celui du document, sauf sous une fourchette entière', () => {
    const copies = [
      { id: 'a', retenue: 40, bareme: 100 },
      { id: 'b', retenue: 80, bareme: 100 }
    ];
    const notes = (f: { min: number | null; max: number | null; bareme: number | null }) => {
      const r = notesDuDevoir(copies, f);
      return r.ok ? [...r.notes.values()].map((n) => Math.round(n * 100) / 100) : r.refus;
    };
    expect(notes({ min: null, max: null, bareme: null })).toEqual([8, 16]);
    expect(notes({ min: null, max: 18, bareme: 80 })).toEqual([10, 20]);
    expect(notes({ min: 6, max: 18, bareme: 80 })).toEqual(notes({ min: 6, max: 18, bareme: null }));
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
