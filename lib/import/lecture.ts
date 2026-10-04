/**
 * **Le chemin commun des imports — la lecture** (chantier 0.13).
 *
 * Un fichier devient des lignes, et des lignes deviennent des valeurs nommées
 * par les champs qu'une action déclare. Rien ici ne touche la base : ce qui
 * se lit se montre d'abord, se corrige, et ne s'écrit que sur geste explicite.
 *
 * - **Les colonnes se reconnaissent à leur en-tête**, jamais à leur place :
 *   l'ordre est libre, les colonnes en trop sont ignorées.
 * - **La ligne d'en-tête se cherche** : un classeur réel commence souvent par
 *   un titre.
 * - **Un champ demandé qui manque arrête tout**, et dit ce qui manque.
 */

export type GenreDeChamp = 'identification' | 'donnee';

export interface ChampImport {
  /** Le nom technique du champ, celui que le serveur lit. */
  cle: string;
  /** L'en-tête attendu, tel qu'on l'écrit dans un tableur. */
  entete: string;
  /** Les autres noms acceptés : `Emails` pour `MAIL`. */
  alias?: readonly string[];
  /**
   * `identification` : une valeur de la base qui désigne la ligne à
   * renseigner ; `donnee` : ce qui s'écrit dans cette ligne.
   */
  genre: GenreDeChamp;
  /** Sans lui, l'en-tête manque et l'import s'arrête. */
  obligatoire?: boolean;
}

/**
 * **Une colonne, dite à qui prépare le fichier** (0.22.3) : ce que la modale
 * d'import montre avant de demander le fichier. Un champ déclaré s'y passe
 * tel quel ; `valeurs` dit ce qui s'y lit.
 */
export interface ColonneDecrite extends Pick<ChampImport, 'entete' | 'alias' | 'obligatoire'> {
  valeurs?: string;
}

export interface DeclarationImport {
  id: string;
  champs: ChampImport[];
  /** Les champs qui nomment une ligne sur sa carte repliée. */
  resume: string[];
}

export interface LigneImportee {
  /** Stable pendant la session d'import : la carte et sa réponse s'y retrouvent. */
  id: string;
  /** D'où elle vient : `feuille · ligne 12`, ou `ligne 12`. */
  source: string;
  valeurs: Record<string, string>;
}

/** Un en-tête comparable : sans casse, sans accent, sans espaces de bord ni doubles. */
export function normaliserEntete(texte: string): string {
  return texte
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * **Une cellule en texte.** Une date arrive d'un classeur comme un instant à
 * minuit UTC : elle se ramène au jour qu'elle nomme par ses composants UTC,
 * jamais par l'horloge de la machine qui lit.
 */
export function cellule(valeur: unknown): string {
  if (valeur === null || valeur === undefined) return '';
  if (valeur instanceof Date) {
    const j = (n: number) => String(n).padStart(2, '0');
    return `${valeur.getUTCFullYear()}-${j(valeur.getUTCMonth() + 1)}-${j(valeur.getUTCDate())}`;
  }
  return String(valeur).trim();
}

export type Entete =
  | { ok: true; ligne: number; colonnes: Record<string, number> }
  | { ok: false; manquants: string[] };

/**
 * **Trouve la ligne d'en-tête** parmi les premières : la première qui porte
 * tous les champs obligatoires. Les champs facultatifs présents s'y rangent.
 */
export function trouverEntete(lignes: unknown[][], champs: ChampImport[], parmi = 30): Entete {
  const noms = (c: ChampImport) => [c.entete, ...(c.alias ?? [])].map(normaliserEntete);
  const obligatoires = champs.filter((c) => c.obligatoire);
  let meilleure: string[] | null = null;

  for (let i = 0; i < Math.min(lignes.length, parmi); i++) {
    const entetes = (lignes[i] ?? []).map((v) => normaliserEntete(cellule(v)));
    const colonnes: Record<string, number> = {};
    for (const champ of champs) {
      const index = entetes.findIndex((e) => e && noms(champ).includes(e));
      if (index >= 0) colonnes[champ.cle] = index;
    }
    const manquants = obligatoires.filter((c) => colonnes[c.cle] === undefined).map((c) => c.entete);
    if (manquants.length === 0 && Object.keys(colonnes).length > 0) return { ok: true, ligne: i, colonnes };
    if (!meilleure || manquants.length < meilleure.length) meilleure = manquants;
  }

  return { ok: false, manquants: meilleure ?? obligatoires.map((c) => c.entete) };
}

/** Les lignes de données sous l'en-tête, les vides écartées. */
export function extraire(
  lignes: unknown[][],
  entete: Extract<Entete, { ok: true }>,
  champs: ChampImport[],
  source: string
): LigneImportee[] {
  const resultat: LigneImportee[] = [];
  for (let i = entete.ligne + 1; i < lignes.length; i++) {
    const valeurs: Record<string, string> = {};
    for (const champ of champs) {
      const index = entete.colonnes[champ.cle];
      valeurs[champ.cle] = index === undefined ? '' : cellule(lignes[i]?.[index]);
    }
    if (Object.values(valeurs).every((v) => v === '')) continue;
    const ou = `ligne ${i + 1}`;
    resultat.push({ id: `${source}#${i + 1}`, source: source ? `${source} · ${ou}` : ou, valeurs });
  }
  return resultat;
}

/**
 * **Un CSV en lignes.** Le séparateur se devine sur la première ligne non
 * vide — la virgule, ou le point-virgule d'un Excel français, ou la
 * tabulation. Les guillemets protègent un séparateur ; `""` est un guillemet.
 * Écrit ici plutôt qu'emprunté : quelques lignes, aucune dépendance à suivre.
 */
export function lireCsv(texte: string): string[][] {
  const lignes = texte.replace(/^\uFEFF/, '').split(/\r?\n/);
  const premiere = lignes.find((l) => l.trim()) ?? '';
  const hors = premiere.replace(/"[^"]*"/g, '');
  const separateur = [';', '\t', ','].reduce(
    (meilleur, s) => (hors.split(s).length > hors.split(meilleur).length ? s : meilleur),
    ','
  );

  return lignes.map((ligne) => {
    const champs: string[] = [];
    let courant = '';
    let entre = false;
    for (let i = 0; i < ligne.length; i++) {
      const c = ligne[i];
      if (c === '"') {
        if (entre && ligne[i + 1] === '"') {
          courant += '"';
          i++;
        } else entre = !entre;
      } else if (c === separateur && !entre) {
        champs.push(courant);
        courant = '';
      } else courant += c;
    }
    champs.push(courant);
    return champs.map((c) => c.trim());
  });
}
