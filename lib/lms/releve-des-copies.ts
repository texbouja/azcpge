/**
 * **Le relevé des copies corrigées** (chantier 0.99, lot 5 ; Sadik,
 * 23 déc. 2026) — pur : ce que le correcteur retient d'une copie, et le
 * classeur qu'il livre à l'administration.
 *
 * La proposition de Claude reste ce qu'elle est (`points`) ; le correcteur
 * reporte ses rectifications question par question, et la note retenue en
 * est la somme. Le classeur ne porte que la note : le détail de la
 * correction reste au correcteur.
 */
import type { PointsDUneQuestion } from '@/db/schema/corrections';
import type { Cellule } from '@/lib/sis/export-releves';
import { segment } from '@/lib/sis/nom-d-export';

/** La catégorie des devoirs surveillés (migration 0047) : la publication où l'on dépose des copies. */
export const CATEGORIE_DS = 'ds';

export interface QuestionDuReleve {
  question: string;
  bareme: number;
  proposee: number;
  /** Ce que le correcteur a reporté ; `null` : la proposition tient. */
  rectifiee: number | null;
}

export interface CopieDuReleve {
  id: string;
  /** Le code d'inscription de l'élève : l'`ID` des relevés du centre. */
  identifiant: string | null;
  nom: string;
  prenom: string;
  classe: string | null;
  questions: QuestionDuReleve[];
  proposee: number;
  retenue: number;
  bareme: number;
  aVerifier: string[];
  /** Le PDF corrigé est encore là ; sinon « Le fichier n'est plus disponible » (lot 7). */
  disponible: boolean;
}

const somme = (l: number[]) => Math.round(l.reduce((s, n) => s + n, 0) * 100) / 100;

/** Les questions d'une copie, ce que le correcteur en a changé, et la note retenue. */
export function copieDuReleve(c: {
  id: string;
  identifiant: string | null;
  nom: string;
  prenom: string;
  classe: string | null;
  points: PointsDUneQuestion[];
  rectifications: Record<string, number>;
  aVerifier: string[];
  disponible?: boolean;
}): CopieDuReleve {
  const questions = c.points.map((q) => ({
    question: q.question,
    bareme: q.bareme,
    proposee: q.points,
    rectifiee: typeof c.rectifications[q.question] === 'number' ? c.rectifications[q.question] : null
  }));
  return {
    id: c.id,
    identifiant: c.identifiant,
    nom: c.nom,
    prenom: c.prenom,
    classe: c.classe,
    questions,
    proposee: somme(questions.map((q) => q.proposee)),
    retenue: somme(questions.map((q) => q.rectifiee ?? q.proposee)),
    bareme: somme(questions.map((q) => q.bareme)),
    aVerifier: c.aVerifier,
    disponible: c.disponible ?? true
  };
}

/**
 * **Ce que vaut une saisie** sur une question : `null` (vide) rend la
 * question à la proposition ; sinon un nombre au quart de point, de 0 au
 * barème. `undefined` : la saisie ne se lit pas.
 */
export function pointsSaisis(brute: unknown, bareme: number): number | null | undefined {
  if (brute === null || brute === undefined || String(brute).trim() === '') return null;
  const n = Number(String(brute).trim().replace(',', '.'));
  if (!Number.isFinite(n) || n < 0 || n > bareme || Math.round(n * 4) !== n * 4) return undefined;
  return n;
}

/** Les en-têtes que lisent les imports du centre (`ID | NOM | PRÉNOM`, comme les autres relevés), puis le devoir. */
const ENTETES = ['ID', 'NOM', 'PRÉNOM', 'Classe', 'Devoir', 'Note', 'Barème'];

/** La feuille du relevé : une ligne par copie, rangée par classe puis par nom ; chacune nomme le devoir. */
export function feuilleDuReleve(titre: string, copies: CopieDuReleve[]): { sheet: string; data: Cellule[][]; columns: Array<{ width: number }>; stickyRowsCount: number } {
  const rangees = [...copies].sort(
    (a, b) => (a.classe ?? '').localeCompare(b.classe ?? '', 'fr') || a.nom.localeCompare(b.nom, 'fr') || a.prenom.localeCompare(b.prenom, 'fr')
  );
  const data: Cellule[][] = [
    ENTETES.map((value) => ({ value, fontWeight: 'bold' as const })),
    ...rangees.map((c) => [
      { value: c.identifiant ?? '', type: String },
      { value: c.nom, type: String },
      { value: c.prenom, type: String },
      { value: c.classe ?? '', type: String },
      { value: titre, type: String },
      { value: c.retenue, type: Number },
      { value: c.bareme, type: Number }
    ])
  ];
  // Un nom de feuille : 31 caractères, sans `[]:*?/\`.
  return { sheet: titre.replace(/[[\]:*?/\\]/g, ' ').slice(0, 31) || 'Relevé', data, columns: [12, 22, 20, 9, 12, 8, 8].map((width) => ({ width })), stickyRowsCount: 1 };
}

/** `ds-6_boujaida.xlsx` : le devoir, puis le correcteur. */
export function nomDuReleve(titre: string, correcteur: string): string {
  return `${[segment(titre), segment(correcteur)].filter(Boolean).join('_') || 'releve'}.xlsx`;
}
