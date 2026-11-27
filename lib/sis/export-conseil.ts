/**
 * **Le classeur du conseil, qui change de grille lui-même** (0.04.13 ; Sadik,
 * 27 nov. 2026 : « que le xlsx exporté porte lui-même la possibilité de
 * changer de grille de coefficients. Les moyennes doivent être des formules »).
 *
 * Deux feuilles :
 *
 * - **la grille du conseil** — en tête, la grille choisie (une liste
 *   déroulante) ; une ligne *Coef.* qui la lit dans la feuille *Grilles* ;
 *   puis, par élève, la moyenne et les deux rangs de chaque matière (des
 *   valeurs : elles ne dépendent pas de la grille), et la **moyenne générale
 *   et ses deux rangs en formules** ;
 * - **Grilles** — une colonne par grille de la filière, une ligne par matière.
 *
 * Les matières sont celles de toutes les grilles de la filière, et celles de
 * l'en-tête : changer de grille ne fait jamais manquer une colonne. Une
 * matière absente d'une grille y pèse zéro. Comme à l'écran (règle 14), une
 * matière qui pèse et que l'élève n'a pas notée lui retire sa moyenne
 * générale ; une dispense (« disp. ») sort du calcul. Chaque formule garde
 * la valeur qu'elle prend avec la grille du conseil (`cache`), pour qui lit
 * le fichier sans tableur. Pur.
 */
import type { Cellule, Feuille, Identites } from '@/lib/sis/export-releves';

export interface GrilleExportee {
  libelle: string;
  coefficients: ReadonlyMap<string, number>;
}

export interface LigneDuClasseur {
  personneId: string;
  eleve: string;
  classe: string;
  matieres: Array<{ matiereId: string; moyenne: number | null; rang: number | null; rangDeClasse: number | null; dispense?: boolean }>;
}

/** La lettre d'une colonne : 0 → A, 26 → AA. Pur. */
export function lettre(i: number): string {
  let s = '';
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

const gras = (value: string, plus: Partial<Cellule> = {}): Cellule => ({ value, type: String, fontWeight: 'bold', ...plus });
const texte = (value: string | null | undefined): Cellule | null => (value ? { value, type: String } : null);
const note = (n: number | null | undefined): Cellule | null => (n === null || n === undefined ? null : { value: n, type: Number, format: '0.00' });
const entier = (n: number | null | undefined): Cellule | null => (n === null || n === undefined ? null : { value: n, type: Number });
const formule = (f: string, cache: number | null, plus: Partial<Cellule> = {}): Cellule => ({ value: f, type: 'Formula', ...(cache === null ? {} : { cache }), ...plus });
/** Une chaîne dans une formule : les guillemets se doublent. */
const chaine = (s: string) => `"${s.replace(/"/g, '""')}"`;

/** La feuille où la liste déroulante se pose, et sa cellule. */
/** C1 : dans les trois colonnes figées, la liste reste visible (Sadik, 27 nov.). */
export const CELLULE_DE_LA_GRILLE = 'C1';
export const FEUILLE_DES_GRILLES = 'Grilles';

export function classeurDuConseil(
  titre: string,
  matieres: Array<{ matiereId: string; matiere: string }>,
  grilles: GrilleExportee[],
  choisie: string,
  lignes: LigneDuClasseur[],
  identites: Identites
): { feuilles: Feuille[]; liste: string } {
  const M = matieres.length;
  const premiere = 4;
  const derniere = premiere + 3 * M - 1;
  const colMG = premiere + 3 * M;
  const L = (c: number) => lettre(c);
  const ligneCoef = 4;
  const debut = 5;
  const fin = debut + Math.max(lignes.length, 1) - 1;
  const G = grilles.length;
  const nG = M + 1;
  const plage = (c: number) => `$${L(c)}$${debut}:$${L(c)}$${fin}`;

  // La grille du conseil donne les valeurs gardées (`cache`).
  const coefsChoisis = grilles.find((g) => g.libelle === choisie)?.coefficients ?? new Map<string, number>();
  const generale = (l: LigneDuClasseur): number | null => {
    let num = 0;
    let den = 0;
    for (const m of matieres) {
      const c = coefsChoisis.get(m.matiereId) ?? 0;
      if (c <= 0) continue;
      const x = l.matieres.find((y) => y.matiereId === m.matiereId);
      if (x?.dispense) continue;
      if (x?.moyenne === null || x?.moyenne === undefined) return null;
      num += c * x.moyenne;
      den += c;
    }
    return den > 0 ? Math.round((num / den) * 100) / 100 : null;
  };
  const mg = lignes.map(generale);
  const rangNiveau = (v: number | null) => (v === null ? null : 1 + mg.filter((x) => x !== null && x > v).length);
  const rangClasse = (i: number) => (mg[i] === null ? null : 1 + mg.filter((x, j) => x !== null && x > mg[i]! && lignes[j].classe === lignes[i].classe).length);

  const selecteur: Array<Cellule | null> = [gras('Grille de coefficients', { columnSpan: 2 }), null, { value: choisie, type: String, fontWeight: 'bold', textColor: '#1d4ed8' }];
  const bloc = (libelle: string): Array<Cellule | null> => [gras(libelle, { columnSpan: 3, align: 'center' }), null, null];
  const sous = (): Array<Cellule | null> => ['Moy.', 'Rg cl.', 'Rg niv.'].map((x) => gras(x, { align: 'center' }));
  const entete1 = [gras('ID'), gras('NOM'), gras('PRÉNOM'), gras('Classe'), ...matieres.flatMap((m) => bloc(m.matiere)), ...bloc('Moyenne générale')];
  const entete2: Array<Cellule | null> = [null, null, null, null, ...matieres.flatMap(() => sous()), ...sous()];
  const coefs: Array<Cellule | null> = [
    null,
    null,
    null,
    gras('Coef.', { align: 'right' }),
    ...matieres.flatMap((m) => [
      formule(
        `IFERROR(INDEX(${FEUILLE_DES_GRILLES}!$B$2:$${L(G)}$${nG},MATCH(${chaine(m.matiere)},${FEUILLE_DES_GRILLES}!$A$2:$A$${nG},0),MATCH($C$1,${FEUILLE_DES_GRILLES}!$B$1:$${L(G)}$1,0)),0)`,
        coefsChoisis.get(m.matiereId) ?? 0,
        { align: 'center' }
      ),
      null,
      null
    ]),
    null,
    null,
    null
  ];

  const donnees = lignes.map((l, i) => {
    const r = debut + i;
    const ligneDeCoefs = `$${L(premiere)}$${ligneCoef}:$${L(derniere)}$${ligneCoef}`;
    const cellules = `${L(premiere)}${r}:${L(derniere)}${r}`;
    const num = `SUMPRODUCT(${ligneDeCoefs},${cellules})`;
    const den = `SUMPRODUCT(${ligneDeCoefs}*ISNUMBER(${cellules}))`;
    const manque = `SUMPRODUCT((${ligneDeCoefs}>0)*(LEN(${cellules})=0))`;
    const ici = `${L(colMG)}${r}`;
    const id = identites.get(l.personneId);
    return [
      texte(id?.code),
      texte(id?.nom ?? l.eleve),
      texte(id?.prenom),
      texte(l.classe),
      ...matieres.flatMap((m): Array<Cellule | null> => {
        const x = l.matieres.find((y) => y.matiereId === m.matiereId);
        if (x?.dispense) return [{ value: 'disp.', type: String, align: 'center' }, null, null];
        return [note(x?.moyenne), entier(x?.rangDeClasse), entier(x?.rang)];
      }),
      formule(`IF(OR(${manque}>0,${den}=0),"",ROUND(${num}/${den},2))`, mg[i], { format: '0.00', fontWeight: 'bold' }),
      formule(`IF(${ici}="","",1+COUNTIFS(${plage(3)},$D${r},${plage(colMG)},">"&${ici}))`, rangClasse(i)),
      formule(`IF(${ici}="","",RANK(${ici},${plage(colMG)}))`, rangNiveau(mg[i]))
    ];
  });

  const principale: Feuille = {
    sheet: titre,
    data: [selecteur, entete1, entete2, coefs, ...donnees],
    columns: [{ width: 12 }, { width: 20 }, { width: 18 }, { width: 10 }, ...matieres.flatMap(() => [{ width: 8 }, { width: 6 }, { width: 6 }]), { width: 9 }, { width: 6 }, { width: 6 }],
    stickyRowsCount: 4,
    stickyColumnsCount: 3
  };
  const lesGrilles: Feuille = {
    sheet: FEUILLE_DES_GRILLES,
    data: [
      [gras('Matière'), ...grilles.map((g) => gras(g.libelle, { align: 'center' }))],
      ...matieres.map((m) => [texte(m.matiere), ...grilles.map((g) => entier(g.coefficients.get(m.matiereId) ?? null))])
    ],
    columns: [{ width: 28 }, ...grilles.map(() => ({ width: 10 }))],
    stickyRowsCount: 1,
    stickyColumnsCount: 1
  };
  return { feuilles: [principale, lesGrilles], liste: `${FEUILLE_DES_GRILLES}!$B$1:$${L(G)}$1` };
}

/**
 * **La liste déroulante de la grille** — la bibliothèque n'écrit pas de
 * validation : on la glisse dans le XML de la première feuille, à la place
 * que le format lui réserve (après les fusions, avant les marges). Pur.
 */
export function poserLaListe(xml: string, cellule: string, source: string): string {
  const validation = `<dataValidations count="1"><dataValidation type="list" allowBlank="0" showInputMessage="1" showErrorMessage="1" sqref="${cellule}"><formula1>${source}</formula1></dataValidation></dataValidations>`;
  const apres = /<(hyperlinks|printOptions|pageMargins|pageSetup|headerFooter|rowBreaks|colBreaks|drawing|legacyDrawing|tableParts|extLst)[\s>/]/.exec(xml.slice(xml.indexOf('</sheetData>')));
  const ou = apres ? xml.indexOf('</sheetData>') + apres.index : xml.lastIndexOf('</worksheet>');
  return xml.slice(0, ou) + validation + xml.slice(ou);
}
