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
  /** Une note saisie (lot 15) : ni détail par question, la note globale seule ; `bareme` vaut alors 0. */
  saisie: boolean;
  /** Une note saisie sans PDF : rien à ouvrir, rien de perdu. */
  sansPdf: boolean;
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
  /** La note globale d'une copie sans détail (lot 15). */
  noteSaisie?: number | null;
  /** La note d'abord saisie, pour une copie sans détail. */
  proposeeSaisie?: number;
  sansPdf?: boolean;
}): CopieDuReleve {
  const questions = c.points.map((q) => ({
    question: q.question,
    bareme: q.bareme,
    proposee: q.points,
    rectifiee: typeof c.rectifications[q.question] === 'number' ? c.rectifications[q.question] : null
  }));
  const saisie = !questions.length && c.noteSaisie !== undefined && c.noteSaisie !== null;
  return {
    id: c.id,
    identifiant: c.identifiant,
    nom: c.nom,
    prenom: c.prenom,
    classe: c.classe,
    questions,
    proposee: saisie ? (c.proposeeSaisie ?? c.noteSaisie!) : somme(questions.map((q) => q.proposee)),
    retenue: saisie ? c.noteSaisie! : somme(questions.map((q) => q.rectifiee ?? q.proposee)),
    bareme: somme(questions.map((q) => q.bareme)),
    aVerifier: c.aVerifier,
    disponible: c.disponible ?? true,
    saisie,
    sansPdf: c.sansPdf ?? false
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

/** Une ligne du relevé exporté : l'élève, son correcteur, sa note brute. */
export interface LigneDuReleve {
  identifiant: string | null;
  nom: string;
  prenom: string;
  classe: string | null;
  correcteur: string;
  brute: number;
}

/**
 * **La règle de la note sur 20**, telle que l'écran l'a choisie : ramenée au
 * barème, ou harmonisée de l'étendue brute **du devoir entier** vers la
 * fourchette. `null` : elle ne se calcule pas (ni barème ni fourchette, ou
 * toutes les copies à la même note).
 */
export type RegleDuReleve = { mode: 'bareme'; bareme: number } | { mode: 'harmonisation'; brutMin: number; brutMax: number; min: number; max: number } | null;

/** La règle d'après le calcul de l'écran (`notesDuDevoir`), et ce qui l'a nourri. Pur. */
export function regleDuReleve(sur20: NotesSur20, f: { min: number | null; max: number | null; bareme: number | null }, baremeDocument: number): RegleDuReleve {
  if (!sur20.ok) return null;
  if (sur20.mode === 'harmonisation') return sur20.source && f.min !== null && f.max !== null ? { mode: 'harmonisation', brutMin: sur20.source.min, brutMax: sur20.source.max, min: f.min, max: f.max } : null;
  const bareme = f.bareme ?? baremeDocument;
  return bareme > 0 ? { mode: 'bareme', bareme } : null;
}

/** Les en-têtes du relevé (Sadik, 27 déc. 2026). */
const ENTETES = ['CODE INSCRIPTION', 'NOM', 'PRENOM', 'Classe', 'DEVOIR', 'CORRECTEUR', 'NOTE BRUTE', 'NOTE'];
/** La colonne de la note brute : les paramètres de la règle s'y alignent, en tête. */
const BRUTE = 'G';

/**
 * **La feuille du relevé** (lots 14 et 15) — remise à l'administration avec
 * les copies, qui vérifie l'un par l'autre : la matière en titre ; les
 * paramètres de la règle, chacun dans sa cellule ; puis une ligne par copie,
 * rangée par nom, avec sa note brute et **la formule** de sa note sur 20,
 * qui lit ces cellules. L'étendue brute est celle du devoir entier : un
 * relevé filtré — un correcteur, une classe — garde les notes de l'écran.
 */
export function feuilleDuReleve(
  matiere: string,
  titre: string,
  lignes: LigneDuReleve[],
  regle: RegleDuReleve
): { sheet: string; data: Array<Array<Cellule | null>>; columns: Array<{ width: number }>; stickyRowsCount: number } {
  const rangees = [...lignes].sort((a, b) => a.nom.localeCompare(b.nom, 'fr') || a.prenom.localeCompare(b.prenom, 'fr'));
  const parametres: Array<[string, number]> =
    regle?.mode === 'bareme'
      ? [['Barème', regle.bareme]]
      : regle?.mode === 'harmonisation'
        ? [
            ['Note brute minimale du devoir', regle.brutMin],
            ['Note brute maximale du devoir', regle.brutMax],
            ['Note minimale /20', regle.min],
            ['Note maximale /20', regle.max]
          ]
        : [];
  // Les lignes du tableur, comptées à partir de 1 : le titre, puis les paramètres.
  const p = (i: number) => `$${BRUTE}$${2 + i}`;
  const formule = (r: number) =>
    regle?.mode === 'bareme'
      ? `=ROUND(${BRUTE}${r}*20/${p(0)},2)`
      : regle?.mode === 'harmonisation'
        ? `=ROUND(${p(2)}+(${BRUTE}${r}-${p(0)})*(${p(3)}-${p(2)})/(${p(1)}-${p(0)}),2)`
        : null;
  const vide = () => ENTETES.map(() => null);
  const premiere = 1 + parametres.length + 3;
  const data: Array<Array<Cellule | null>> = [
    [{ value: matiere, fontWeight: 'bold', columnSpan: ENTETES.length }, ...ENTETES.slice(1).map(() => null)],
    ...parametres.map(([libelle, valeur]) => [
      { value: libelle, columnSpan: 6, align: 'right' as const },
      null,
      null,
      null,
      null,
      null,
      { value: valeur, type: Number },
      null
    ]),
    vide(),
    ENTETES.map((value) => ({ value, fontWeight: 'bold' as const })),
    ...rangees.map((c, i) => {
      const f = formule(premiere + i);
      return [
        { value: c.identifiant ?? '', type: String },
        { value: c.nom, type: String },
        { value: c.prenom, type: String },
        { value: c.classe ?? '', type: String },
        { value: titre, type: String },
        { value: c.correcteur, type: String },
        { value: c.brute, type: Number },
        f ? { value: f, type: 'Formula' as const } : null
      ];
    })
  ];
  // Un nom de feuille : 31 caractères, sans `[]:*?/\`.
  return {
    sheet: titre.replace(/[[\]:*?/\\]/g, ' ').slice(0, 31) || 'Relevé',
    data,
    columns: [18, 22, 20, 9, 12, 24, 11, 8].map((width) => ({ width })),
    stickyRowsCount: premiere - 1
  };
}

/** `ds-6.xlsx` : le devoir. */
export function nomDuReleve(titre: string): string {
  return `${segment(titre) || 'releve'}.xlsx`;
}
