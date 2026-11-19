/**
 * **L'export des relevés en classeur** (chantier 0.04.11) — ce que l'écran
 * montre, en feuilles. Pur : il compose les feuilles, la route les écrit
 * (`write-excel-file/node`).
 *
 * - *Par matière* : une feuille par grille (classe, matière) — ses devoirs,
 *   la moyenne, le rang dans la classe et dans le niveau ;
 * - *Par élève* : une feuille par classe — par matière, la moyenne et ses
 *   deux rangs ; puis la moyenne générale, sous la grille de coefficients
 *   choisie, et ses deux rangs.
 */
import { moyenneIndicative, moyennesDeLaGrille } from '@/lib/sis/moyennes';
import type { RangsDeLEleve } from '@/lib/sis/rangs-des-moyennes';
import type { GrilleRangee } from '@/lib/sis/releve-par-matiere';
import type { TableauDeColles } from '@/lib/sis/tableau-de-colles';

/** Une cellule de `write-excel-file` : ce que nous en employons. */
export interface Cellule {
  value?: string | number | boolean | null;
  type?: typeof String | typeof Number | typeof Boolean | 'Formula';
  format?: string;
  fontWeight?: 'bold';
  align?: 'left' | 'center' | 'right';
  alignVertical?: 'top' | 'center' | 'bottom';
  columnSpan?: number;
  rowSpan?: number;
  textColor?: string;
  /** La valeur d'une formule, gardée dans le fichier pour qui ne calcule pas (`figerLesValeurs`). */
  cache?: number;
}
export interface Feuille {
  sheet: string;
  data: Array<Array<Cellule | null>>;
  columns: Array<{ width: number }>;
  stickyRowsCount: number;
  stickyColumnsCount: number;
}

const LONGUEUR_MAX = 31;

/**
 * **Le nom d'une feuille** : Excel refuse `[]/\:*?` et plus de 31 signes.
 * « MP* » s'écrit MPETOILE (Sadik, 17 nov. 2026), comme dans le colloscope
 * du centre ; deux noms égaux après coupe prennent un numéro.
 */
export function nomDeFeuille(voulu: string, pris: Set<string>): string {
  const propre = voulu
    .replace(/\*/g, 'ETOILE')
    .replace(/[[\]/\\:?]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim() || 'Feuille';
  let nom = propre.slice(0, LONGUEUR_MAX).trim();
  for (let n = 2; pris.has(nom.toLowerCase()); n++) {
    const suffixe = ` (${n})`;
    nom = propre.slice(0, LONGUEUR_MAX - suffixe.length).trim() + suffixe;
  }
  pris.add(nom.toLowerCase());
  return nom;
}

const gras = (value: string, plus: Partial<Cellule> = {}): Cellule => ({ value, type: String, fontWeight: 'bold', ...plus });
const note = (n: number | null | undefined): Cellule | null => (n === null || n === undefined ? null : { value: n, type: Number, format: '0.00' });
const rang = (r: number | undefined): Cellule | null => (r === undefined ? null : { value: r, type: Number });
const jjmm = (jour: string) => `${jour.slice(8, 10)}/${jour.slice(5, 7)}`;

/** *Par matière* : une feuille par grille ; `trimestre` réduit aux devoirs de ce trimestre. */
export function feuillesParMatiere(grilles: GrilleRangee[], { trimestre = null }: { trimestre?: number | null } = {}): Feuille[] {
  const pris = new Set<string>();
  return grilles.flatMap((g) => {
    const devoirs = trimestre === null ? g.devoirs : g.devoirs.filter((d) => d.trimestre === trimestre);
    if (!devoirs.length) return [];
    const moyennes = moyennesDeLaGrille({ devoirs, eleves: g.eleves }, (d) => Number(d.coefficient));
    const rangs = g.rangs[trimestre === null ? '' : String(trimestre)] ?? {};
    const n = devoirs.length;
    const entete1: Array<Cellule | null> = [
      gras('Élève', { rowSpan: 2 }),
      ...devoirs.map((d) => gras(d.libelle, { align: 'center' })),
      gras('Moyenne', { rowSpan: 2, align: 'center' }),
      gras('Rang', { columnSpan: 2, align: 'center' }),
      null
    ];
    const entete2: Array<Cellule | null> = [
      null,
      ...devoirs.map((d) => ({ value: `${jjmm(d.jour)} · coef. ${Number(d.coefficient)}`, type: String, align: 'center' as const })),
      null,
      gras('Classe', { align: 'center' }),
      gras(g.niveau, { align: 'center' })
    ];
    const lignes = g.eleves.map((e) => {
      const r = rangs[e.personneId];
      return [
        { value: e.eleve, type: String },
        ...devoirs.map((d) => (d.sansEchelle ? null : e.absents?.includes(d.id) ? { value: 'abs', type: String, align: 'center' as const } : note(e.notes[d.id]))),
        note(moyennes.get(e.personneId)?.valeur),
        rang(r?.classe[0]),
        rang(r?.niveau[0])
      ] as Array<Cellule | null>;
    });
    return [
      {
        sheet: nomDeFeuille(`${g.classe} ${g.matiere}`, pris),
        data: [entete1, entete2, ...lignes],
        columns: [{ width: 28 }, ...Array.from({ length: n }, () => ({ width: 14 })), { width: 10 }, { width: 8 }, { width: 8 }],
        stickyRowsCount: 2,
        stickyColumnsCount: 1
      }
    ];
  });
}

export interface ClasseParEleve {
  classe: string;
  niveau: string;
  /** La grille de coefficients de la moyenne générale ; `null` : moyenne simple. */
  ponderation: { id: string; coefficients: Record<string, number> } | null;
  fiches: Array<{
    personneId: string;
    eleve: string;
    matieres: Array<{ matiereId: string; matiere: string; moyenne: number | null; rang?: RangsDeLEleve | null }>;
    rangs: Record<string, RangsDeLEleve>;
  }>;
}

/** *Par élève* : une feuille par classe. */
export function feuillesParEleve(classes: ClasseParEleve[]): Feuille[] {
  const pris = new Set<string>();
  return classes.map((c) => {
    const matieres = [...new Map(c.fiches.flatMap((f) => f.matieres.map((m) => [m.matiereId, m.matiere] as const)))].sort((a, b) => a[1].localeCompare(b[1], 'fr'));
    const bloc = (titre: string): Array<Cellule | null> => [gras(titre, { columnSpan: 3, align: 'center' }), null, null];
    const sous = (): Array<Cellule | null> => [gras('Moyenne', { align: 'center' }), gras('Classe', { align: 'center' }), gras(c.niveau, { align: 'center' })];
    const entete1 = [gras('Élève', { rowSpan: 2 }), ...matieres.flatMap(([, nom]) => bloc(nom)), ...bloc('Moyenne générale')];
    const entete2 = [null, ...matieres.flatMap(() => sous()), ...sous()];
    const lignes = c.fiches.map((f) => {
      const parMatiere = new Map(f.matieres.map((m) => [m.matiereId, m]));
      const generale = moyenneIndicative(f.matieres, c.ponderation?.coefficients ?? null);
      const rg = f.rangs[c.ponderation?.id ?? ''];
      return [
        { value: f.eleve, type: String },
        ...matieres.flatMap(([id]) => {
          const m = parMatiere.get(id);
          return [note(m?.moyenne), rang(m?.rang?.classe[0]), rang(m?.rang?.niveau[0])];
        }),
        note(generale),
        rang(generale === null ? undefined : rg?.classe[0]),
        rang(generale === null ? undefined : rg?.niveau[0])
      ] as Array<Cellule | null>;
    });
    return {
      sheet: nomDeFeuille(c.classe, pris),
      data: [entete1, entete2, ...lignes],
      columns: [{ width: 28 }, ...Array.from({ length: 3 * (matieres.length + 1) }, (_, i) => ({ width: i % 3 === 0 ? 10 : 7 }))],
      stickyRowsCount: 2,
      stickyColumnsCount: 1
    };
  });
}

/**
 * *Relevés de colles* : une feuille par (classe, matière) — une colonne par
 * semaine de colle (son numéro, son lundi), la moyenne de la période.
 */
export function feuillesDeColles(tableaux: Array<{ classe: string; matiere: string; tableau: TableauDeColles }>): Feuille[] {
  const pris = new Set<string>();
  return tableaux
    .filter((x) => x.tableau.semaines.length > 0)
    .map(({ classe, matiere, tableau }) => {
      const entete1: Array<Cellule | null> = [gras('Élève', { rowSpan: 2 }), ...tableau.semaines.map((s) => gras(s.rang ? `S${s.rang}` : '·', { align: 'center' })), gras('Moyenne', { rowSpan: 2, align: 'center' })];
      const entete2: Array<Cellule | null> = [null, ...tableau.semaines.map((s) => ({ value: jjmm(s.lundi), type: String, align: 'center' as const })), null];
      const lignes = tableau.lignes.map((l) => [
        { value: l.eleve, type: String },
        ...tableau.semaines.map((s): Cellule | null => {
          const colles = l.parSemaine.get(s.lundi) ?? [];
          if (!colles.length) return null;
          // Deux colles la même semaine (un rattrapage) : les deux, côte à côte.
          if (colles.length > 1) return { value: colles.map((c) => (c.absent ? 'abs' : String(c.note ?? ''))).join(' / '), type: String, align: 'center' };
          const c = colles[0];
          return c.absent ? { value: 'abs', type: String, align: 'center' } : note(c.note);
        }),
        note(l.moyenne)
      ]);
      return {
        sheet: nomDeFeuille(`${classe} ${matiere}`, pris),
        data: [entete1, entete2, ...lignes],
        columns: [{ width: 28 }, ...tableau.semaines.map(() => ({ width: 8 })), { width: 10 }],
        stickyRowsCount: 2,
        stickyColumnsCount: 1
      };
    });
}
