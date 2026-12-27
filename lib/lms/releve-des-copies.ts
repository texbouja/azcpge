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
import { notesSur20, type NotesSur20 } from '@/lib/sis/calcul';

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

/** Le barème d'un devoir, d'après son document : le total des points de ses copies. */
export const baremeDuDocument = (copies: Array<{ bareme: number }>) => Math.max(0, ...copies.map((c) => c.bareme));

/**
 * **La note harmonisée sur 20 des copies d'un devoir** (lots 13 et 14) — la
 * règle commune de la saisie des notes, sur toutes les copies du devoir : la
 * fourchette entière l'emporte ; sans elle, la note est ramenée au barème,
 * celui posé par les correcteurs ou, à défaut, celui du document. Pur.
 */
export function notesDuDevoir(copies: Array<{ id: string; retenue: number; bareme: number }>, f: { min: number | null; max: number | null; bareme: number | null }): NotesSur20 {
  const bareme = f.bareme ?? (baremeDuDocument(copies) || null);
  return notesSur20(
    copies.map((c) => ({ personneId: c.id, valeur: c.retenue, absent: false, sur20Fixee: null })),
    { bareme, min: f.min, max: f.max }
  );
}

/** Une ligne du relevé exporté : l'élève, son correcteur, sa note harmonisée sur 20 (`null` : elle ne se calcule pas). */
export interface LigneDuReleve {
  identifiant: string | null;
  nom: string;
  prenom: string;
  classe: string | null;
  correcteur: string;
  note: number | null;
}

/** Les en-têtes du relevé (Sadik, 27 déc. 2026) ; la note brute n'y est pas. */
const ENTETES = ['CODE INSCRIPTION', 'NOM', 'PRENOM', 'Classe', 'DEVOIR', 'CORRECTEUR', 'NOTE'];

/**
 * **La feuille du relevé** (lot 14) : en tête, la matière et le devoir ; puis
 * une ligne par copie, rangée par nom d'élève, avec sa note harmonisée.
 */
export function feuilleDuReleve(
  matiere: string,
  titre: string,
  lignes: LigneDuReleve[]
): { sheet: string; data: Array<Array<Cellule | null>>; columns: Array<{ width: number }>; stickyRowsCount: number } {
  const rangees = [...lignes].sort((a, b) => a.nom.localeCompare(b.nom, 'fr') || a.prenom.localeCompare(b.prenom, 'fr'));
  const data: Array<Array<Cellule | null>> = [
    [{ value: matiere, fontWeight: 'bold', columnSpan: ENTETES.length }, ...ENTETES.slice(1).map(() => null)],
    ENTETES.map(() => null),
    ENTETES.map((value) => ({ value, fontWeight: 'bold' as const })),
    ...rangees.map((c) => [
      { value: c.identifiant ?? '', type: String },
      { value: c.nom, type: String },
      { value: c.prenom, type: String },
      { value: c.classe ?? '', type: String },
      { value: titre, type: String },
      { value: c.correcteur, type: String },
      c.note === null ? null : { value: c.note, type: Number }
    ])
  ];
  // Un nom de feuille : 31 caractères, sans `[]:*?/\`.
  return { sheet: titre.replace(/[[\]:*?/\\]/g, ' ').slice(0, 31) || 'Relevé', data, columns: [18, 22, 20, 9, 12, 24, 8].map((width) => ({ width })), stickyRowsCount: 3 };
}

/** `ds-6.xlsx` : le devoir. */
export function nomDuReleve(titre: string): string {
  return `${segment(titre) || 'releve'}.xlsx`;
}
