import { parse, YAMLParseError } from 'yaml';

/**
 * **L'en-tête YAML d'un document** (chantier 0.32.7) — celui d'Obsidian et
 * de Pandoc : en tête du texte, entre deux lignes `---` (la seconde peut
 * être `...`). Sans ligne de fermeture, pas d'en-tête : le texte se lit
 * comme avant. Un en-tête invalide reste un en-tête — l'éditeur le signale,
 * le reste l'ignore.
 *
 * Pur : ni base, ni DOM — serveur et navigateur.
 */

/** Le genre d'un document, que dit sa métadonnée `type`. */
export const TYPES_DE_DOCUMENT = [
  { nom: 'cours', libelle: 'Cours' },
  { nom: 'exercices', libelle: 'Exercices' },
  { nom: 'ds', libelle: 'Devoir surveillé' },
  { nom: 'dl', libelle: 'Devoir libre' },
  { nom: 'concours', libelle: 'Sujet de concours' },
  { nom: 'colle', libelle: 'Planche de colle' },
  { nom: 'banque', libelle: 'Banque de planches' }
] as const;

export type TypeDeDocument = (typeof TYPES_DE_DOCUMENT)[number]['nom'];

/** Les clés connues de l'en-tête, et ce qu'elles disent — la complétion les propose. */
export const CLES_DE_L_ENTETE = [
  { nom: 'type', libelle: 'Le genre du document' },
  { nom: 'tags', libelle: 'Les étiquettes (un article du blog)' }
] as const;

export interface Entete {
  /** Le texte de l'en-tête, délimiteurs compris, tel qu'écrit — retour à la ligne final compris. */
  brut: string;
  /** Le YAML entre les délimiteurs. */
  yaml: string;
  /** La table lue ; nulle si le YAML ne se lit pas, ou n'est pas une table. */
  donnees: Record<string, unknown> | null;
  erreur: { message: string; ligne: number | null } | null;
}

const OUVRE = /^\uFEFF?---[ \t]*$/;
const FERME = /^(---|\.\.\.)[ \t]*$/;

/** **L'en-tête et le corps** : le corps est ce qui se rend ; l'en-tête, ce qui se lit à part. */
export function separerEntete(texte: string): { entete: Entete | null; corps: string } {
  const lignes = texte.split('\n');
  if (!OUVRE.test((lignes[0] ?? '').replace(/\r$/, ''))) return { entete: null, corps: texte };
  const fin = lignes.findIndex((l, i) => i > 0 && FERME.test(l.replace(/\r$/, '')));
  if (fin < 0) return { entete: null, corps: texte };
  const yaml = lignes.slice(1, fin).join('\n');
  const brut = lignes.slice(0, fin + 1).join('\n') + (fin + 1 < lignes.length ? '\n' : '');
  const corps = lignes.slice(fin + 1).join('\n');
  return { entete: { brut, yaml, ...lireLeYaml(yaml) }, corps };
}

/** Une tabulation d'indentation vaut deux espaces : YAML la refuse, un éditeur la pose d'une touche. Pur. */
export const sansTabulations = (yaml: string): string => yaml.replace(/^[ \t]+/gm, (marge) => marge.replace(/\t/g, '  '));

function lireLeYaml(yaml: string): Pick<Entete, 'donnees' | 'erreur'> {
  if (!yaml.trim()) return { donnees: {}, erreur: null };
  try {
    const lu: unknown = parse(sansTabulations(yaml));
    if (lu === null || lu === undefined) return { donnees: {}, erreur: null };
    if (typeof lu !== 'object' || Array.isArray(lu)) return { donnees: null, erreur: { message: 'L’en-tête doit être une table de clés.', ligne: null } };
    return { donnees: lu as Record<string, unknown>, erreur: null };
  } catch (e) {
    // La ligne, dans l'en-tête : la première ligne du YAML est la deuxième du document.
    const ligne = e instanceof YAMLParseError && e.linePos ? e.linePos[0].line : null;
    return { donnees: null, erreur: { message: e instanceof Error ? e.message.split('\n')[0] : 'YAML illisible.', ligne } };
  }
}

/** Le texte sans son en-tête : ce que rendent la visionneuse, la présentation et le PDF. */
export const sansEntete = (texte: string): string => separerEntete(texte).corps;

/** Le type du document, s'il est l'un de ceux qu'on connaît. */
export function typeDuDocument(texte: string): TypeDeDocument | null {
  const t = separerEntete(texte).entete?.donnees?.type;
  return TYPES_DE_DOCUMENT.find((x) => x.nom === t)?.nom ?? null;
}

export const libelleDuType = (type: string): string | null => TYPES_DE_DOCUMENT.find((x) => x.nom === type)?.libelle ?? null;
