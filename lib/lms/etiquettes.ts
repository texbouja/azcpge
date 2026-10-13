import { separerEntete } from '@/lib/lms/entete';

/**
 * **Les étiquettes d'un article** (chantier 0.36, plan § 2) — l'en-tête YAML
 * (`tags`, liste ou chaîne) et les `#étiquettes` du texte, réunies.
 *
 * Une `#étiquette` : un `#` en début de ligne ou après une espace ou une
 * parenthèse, suivi d'une lettre, puis de lettres, chiffres, `_`, `-`, `/`.
 * Un titre Markdown (`# Titre`) n'en est pas une — le `#` y est suivi d'une
 * espace —, ni ce qui est dans du code, une formule ou l'adresse d'un lien.
 *
 * Pur : serveur et navigateur.
 */
export interface Etiquette {
  /** Sans casse ni accents : ce qui se compare. */
  cle: string;
  /** Telle que sa première occurrence l'écrit : ce qui s'affiche. */
  libelle: string;
}

/** Le motif d'une `#étiquette` dans un texte : le groupe 2 est l'étiquette, sans `#`. */
export const MOTIF_D_ETIQUETTE = /(^|[\s(])#(\p{L}[\p{L}\p{N}_\-/]*)/gu;

/** `#Séries` et `séries` : `series`. Pur. */
export function cleDEtiquette(brut: string): string {
  return brut
    .replace(/^#/, '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase();
}

/** Ce qui, dans un texte, n'est pas de la prose : code, formules, adresses de liens. */
function sansCodeNiFormules(corps: string): string {
  return corps
    .replace(/^(```|~~~)[^\n]*\n[\s\S]*?^\1[^\n]*$/gm, ' ')
    .replace(/`[^`\n]*`/g, ' ')
    .replace(/\$\$[\s\S]*?\$\$/g, ' ')
    .replace(/\$[^$\n]*\$/g, ' ')
    .replace(/\]\([^)]*\)/g, '] ')
    .replace(/<[^>]*>/g, ' ');
}

/** Les étiquettes de l'en-tête : une liste, ou une chaîne séparée de virgules. */
function etiquettesDeLEntete(tags: unknown): string[] {
  const brutes = Array.isArray(tags) ? tags : typeof tags === 'string' ? tags.split(',') : [];
  return brutes
    .filter((t): t is string | number => typeof t === 'string' || typeof t === 'number')
    .map((t) => String(t).trim().replace(/^#/, ''))
    .filter((t) => /^\p{L}[\p{L}\p{N}_\-/]*$/u.test(t));
}

/** **Les étiquettes d'un texte**, l'en-tête d'abord, chacune une fois. Pur. */
export function etiquettesDuTexte(texte: string): Etiquette[] {
  const { entete, corps } = separerEntete(texte.replace(/\r\n?/g, '\n'));
  const brutes = [...etiquettesDeLEntete(entete?.donnees?.tags), ...[...sansCodeNiFormules(corps).matchAll(MOTIF_D_ETIQUETTE)].map((m) => m[2].replace(/[-/]+$/, ''))];
  const vues = new Map<string, Etiquette>();
  for (const libelle of brutes) {
    const cle = cleDEtiquette(libelle);
    if (cle && cle.length <= 60 && !vues.has(cle)) vues.set(cle, { cle, libelle });
  }
  return [...vues.values()].slice(0, 30);
}

/** **Le temps de lecture**, en minutes : deux cents mots à la minute, une au moins. Pur. */
export function tempsDeLecture(texte: string): number {
  const mots = sansCodeNiFormules(separerEntete(texte).corps).match(/[\p{L}\p{N}]+/gu)?.length ?? 0;
  return Math.max(1, Math.round(mots / 200));
}
