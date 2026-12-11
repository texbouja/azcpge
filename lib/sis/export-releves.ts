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
 *
 * **L'élève tient les premières colonnes** (Sadik, 20 nov. 2026) : `ID`
 * (son code d'inscription), `NOM`, `PRÉNOM` — les en-têtes que lisent les
 * imports du centre, pour qu'un relevé se recoupe d'un fichier à l'autre.
 */
import { moyenneIndicative, moyennesDeLaGrille, numerosDesDevoirs } from '@/lib/sis/moyennes';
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

/** Ce qui désigne un élève dans un fichier : son code d'inscription, son nom, son prénom. */
export interface IdentiteExportee {
  code: string | null;
  nom: string;
  prenom: string;
}
export type Identites = ReadonlyMap<string, IdentiteExportee>;

const gras = (value: string, plus: Partial<Cellule> = {}): Cellule => ({ value, type: String, fontWeight: 'bold', ...plus });

const COLONNES_D_IDENTITE = 3;
const LARGEURS_D_IDENTITE = [{ width: 12 }, { width: 20 }, { width: 18 }];
/** Les en-têtes de l'élève, sur deux lignes : celles des imports (`ID | NOM | PRÉNOM`). */
const enteteDIdentite = (): Array<Cellule | null> => ['ID', 'NOM', 'PRÉNOM'].map((x) => gras(x, { rowSpan: 2 }));
const sousEnteteDIdentite = (): Array<Cellule | null> => [null, null, null];
/** Ses trois cellules ; inconnu de `identites`, son nom affiché tient lieu de nom. */
function identiteDe(identites: Identites, personneId: string, eleve: string): Array<Cellule | null> {
  const i = identites.get(personneId);
  const texte = (value: string | null | undefined): Cellule | null => (value ? { value, type: String } : null);
  return i ? [texte(i.code), texte(i.nom), texte(i.prenom)] : [null, texte(eleve), null];
}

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

const note = (n: number | null | undefined): Cellule | null => (n === null || n === undefined ? null : { value: n, type: Number, format: '0.00' });
const rang = (r: number | undefined): Cellule | null => (r === undefined ? null : { value: r, type: Number });
const jjmm = (jour: string) => `${jour.slice(8, 10)}/${jour.slice(5, 7)}`;

/** *Par matière* : une feuille par grille ; `trimestre` réduit aux devoirs de ce trimestre. */
export function feuillesParMatiere(grilles: GrilleRangee[], { trimestre = null, identites = new Map() }: { trimestre?: number | null; identites?: Identites } = {}): Feuille[] {
  const pris = new Set<string>();
  return grilles.flatMap((g) => {
    const devoirs = trimestre === null ? g.devoirs : g.devoirs.filter((d) => d.trimestre === trimestre);
    if (!devoirs.length) return [];
    const moyennes = moyennesDeLaGrille({ devoirs, eleves: g.eleves }, (d) => Number(d.coefficient));
    const rangs = g.rangs[trimestre === null ? '' : String(trimestre)] ?? {};
    const n = devoirs.length;
    // « DS 1 », « DS 2 »… sur l'année ; « Colle » pour la moyenne de colles — comme l'écran (26 nov. 2026).
    const numeros = numerosDesDevoirs(g.devoirs);
    const titre = (id: string) => (numeros.get(id) === 'colle' ? 'Colle' : `DS ${numeros.get(id)}`);
    const entete1: Array<Cellule | null> = [
      ...enteteDIdentite(),
      ...devoirs.map((d) => gras(titre(d.id), { align: 'center' })),
      gras('Moyenne', { rowSpan: 2, align: 'center' }),
      gras('Rang', { columnSpan: 2, align: 'center' }),
      null
    ];
    const entete2: Array<Cellule | null> = [
      ...sousEnteteDIdentite(),
      ...devoirs.map((d) => ({ value: numeros.get(d.id) === 'colle' ? `coef. ${Number(d.coefficient)}` : `${jjmm(d.jour)} · coef. ${Number(d.coefficient)}`, type: String, align: 'center' as const })),
      null,
      gras('Classe', { align: 'center' }),
      gras(g.niveau, { align: 'center' })
    ];
    const lignes = g.eleves.map((e) => {
      const r = rangs[e.personneId];
      return [
        ...identiteDe(identites, e.personneId, e.eleve),
        ...devoirs.map((d) => (d.sansEchelle ? null : e.absents?.includes(d.id) ? { value: 'abs', type: String, align: 'center' as const } : e.dispenses?.includes(d.id) ? { value: 'disp.', type: String, align: 'center' as const } : note(e.notes[d.id]))),
        note(moyennes.get(e.personneId)?.valeur),
        rang(r?.classe[0]),
        rang(r?.niveau[0])
      ] as Array<Cellule | null>;
    });
    return [
      {
        sheet: nomDeFeuille(`${g.classe} ${g.matiere}`, pris),
        data: [entete1, entete2, ...lignes],
        columns: [...LARGEURS_D_IDENTITE, ...Array.from({ length: n }, () => ({ width: 14 })), { width: 10 }, { width: 8 }, { width: 8 }],
        stickyRowsCount: 2,
        stickyColumnsCount: COLONNES_D_IDENTITE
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
export function feuillesParEleve(classes: ClasseParEleve[], identites: Identites = new Map()): Feuille[] {
  const pris = new Set<string>();
  return classes.map((c) => {
    const matieres = [...new Map(c.fiches.flatMap((f) => f.matieres.map((m) => [m.matiereId, m.matiere] as const)))].sort((a, b) => a[1].localeCompare(b[1], 'fr'));
    const bloc = (titre: string): Array<Cellule | null> => [gras(titre, { columnSpan: 3, align: 'center' }), null, null];
    const sous = (): Array<Cellule | null> => [gras('Moyenne', { align: 'center' }), gras('Classe', { align: 'center' }), gras(c.niveau, { align: 'center' })];
    const entete1 = [...enteteDIdentite(), ...matieres.flatMap(([, nom]) => bloc(nom)), ...bloc('Moyenne générale')];
    const entete2 = [...sousEnteteDIdentite(), ...matieres.flatMap(() => sous()), ...sous()];
    const lignes = c.fiches.map((f) => {
      const parMatiere = new Map(f.matieres.map((m) => [m.matiereId, m]));
      const generale = moyenneIndicative(f.matieres, c.ponderation?.coefficients ?? null);
      const rg = f.rangs[c.ponderation?.id ?? ''];
      return [
        ...identiteDe(identites, f.personneId, f.eleve),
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
      columns: [...LARGEURS_D_IDENTITE, ...Array.from({ length: 3 * (matieres.length + 1) }, (_, i) => ({ width: i % 3 === 0 ? 10 : 7 }))],
      stickyRowsCount: 2,
      stickyColumnsCount: COLONNES_D_IDENTITE
    };
  });
}

/**
 * *Relevés de colles* : une feuille par (classe, matière) — une colonne par
 * semaine de colle (son numéro, son lundi), la moyenne de la période.
 */
export function feuillesDeColles(tableaux: Array<{ classe: string; matiere: string; tableau: TableauDeColles }>, identites: Identites = new Map()): Feuille[] {
  const pris = new Set<string>();
  return tableaux
    .filter((x) => x.tableau.semaines.length > 0)
    .map(({ classe, matiere, tableau }) => {
      const entete1: Array<Cellule | null> = [...enteteDIdentite(), ...tableau.semaines.map((s) => gras(s.rang ? `S${s.rang}` : '·', { align: 'center' })), gras('Moyenne', { rowSpan: 2, align: 'center' })];
      const entete2: Array<Cellule | null> = [...sousEnteteDIdentite(), ...tableau.semaines.map((s) => ({ value: jjmm(s.lundi), type: String, align: 'center' as const })), null];
      const lignes = tableau.lignes.map((l) => [
        ...identiteDe(identites, l.personneId, l.eleve),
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
        columns: [...LARGEURS_D_IDENTITE, ...tableau.semaines.map(() => ({ width: 8 })), { width: 10 }],
        stickyRowsCount: 2,
        stickyColumnsCount: COLONNES_D_IDENTITE
      };
    });
}

/** Une carte de *Appréciations* : ce que l'export en reprend. */
export interface CarteDAppreciations {
  classe: string;
  matiere: string;
  devoirs: Array<{ id: string; jour: string; trimestre: number | null; source?: string | null }>;
  eleves: Array<{
    personneId: string;
    eleve: string;
    notes: Record<string, number | null>;
    absents: string[];
    parTrimestre: Record<string, { moyenne: number | null; rang: number | null }>;
    textes: Record<string, string>;
  }>;
}

const texteLong = (value: string | null | undefined): Cellule | null => (value ? { value, type: String, alignVertical: 'top' } : null);

/**
 * *Appréciations*, sur le trimestre : une feuille par carte (classe,
 * matière) — les devoirs du trimestre, la moyenne, le rang dans la classe,
 * l'appréciation.
 */
export function feuillesDAppreciations(cartes: CarteDAppreciations[], trimestre: number, identites: Identites = new Map()): Feuille[] {
  const pris = new Set<string>();
  return cartes.map((c) => {
    const devoirs = c.devoirs.filter((d) => d.trimestre === trimestre).sort((a, b) => a.jour.localeCompare(b.jour));
    const numeros = numerosDesDevoirs(c.devoirs);
    const entete1: Array<Cellule | null> = [
      ...enteteDIdentite(),
      ...devoirs.map((d) => gras(numeros.get(d.id) === 'colle' ? 'Colle' : `DS ${numeros.get(d.id)}`, { align: 'center' })),
      gras('Moyenne', { rowSpan: 2, align: 'center' }),
      gras('Rang', { rowSpan: 2, align: 'center' }),
      gras('Appréciation', { rowSpan: 2 })
    ];
    const entete2: Array<Cellule | null> = [
      ...sousEnteteDIdentite(),
      ...devoirs.map((d) => (numeros.get(d.id) === 'colle' ? null : { value: jjmm(d.jour), type: String, align: 'center' as const })),
      null,
      null,
      null
    ];
    const lignes = c.eleves.map((e) => {
      const bilan = e.parTrimestre[String(trimestre)];
      return [
        ...identiteDe(identites, e.personneId, e.eleve),
        ...devoirs.map((d) => (e.absents.includes(d.id) ? { value: 'abs', type: String, align: 'center' as const } : note(e.notes[d.id]))),
        note(bilan?.moyenne),
        rang(bilan?.rang ?? undefined),
        texteLong(e.textes[String(trimestre)])
      ] as Array<Cellule | null>;
    });
    return {
      sheet: nomDeFeuille(`${c.classe} ${c.matiere}`, pris),
      data: [entete1, entete2, ...lignes],
      columns: [...LARGEURS_D_IDENTITE, ...devoirs.map(() => ({ width: 8 })), { width: 10 }, { width: 7 }, { width: 80 }],
      stickyRowsCount: 2,
      stickyColumnsCount: COLONNES_D_IDENTITE
    };
  });
}

/** *Appréciations*, sur un devoir : une feuille — la classe, la note sur 20, le rang dans l'épreuve, l'appréciation. */
export function feuilleDAppreciationsDuDevoir(
  devoir: { libelle: string; matiere: string | null },
  lignes: Array<{ personneId: string; eleve: string; classe: string | null; absent: boolean; sur20: number | null; rang: number | null; texte: string }>,
  identites: Identites = new Map()
): Feuille {
  const entete: Array<Cellule | null> = [gras('ID'), gras('NOM'), gras('PRÉNOM'), gras('Classe'), gras('Note /20', { align: 'center' }), gras('Rang', { align: 'center' }), gras('Appréciation')];
  return {
    sheet: nomDeFeuille(devoir.libelle, new Set()),
    data: [
      entete,
      ...lignes.map((l) => [
        ...identiteDe(identites, l.personneId, l.eleve),
        l.classe ? { value: l.classe, type: String } : null,
        l.absent ? { value: 'abs', type: String, align: 'center' as const } : note(l.sur20),
        rang(l.rang ?? undefined),
        texteLong(l.texte)
      ] as Array<Cellule | null>)
    ],
    columns: [...LARGEURS_D_IDENTITE, { width: 10 }, { width: 9 }, { width: 7 }, { width: 80 }],
    stickyRowsCount: 1,
    stickyColumnsCount: COLONNES_D_IDENTITE
  };
}
