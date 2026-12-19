/**
 * **Les adresses du Mur** (chantier 0.60) — et celles, d'avant, qui mènent
 * encore : les courriers des annonces et des commentaires portent des liens
 * vers `/lms/annonces/<id>` et `/lms/blog/<id>`. Pur.
 */
export const HREF_MUR = '/mur';
export const HREF_MUR_ANNONCES = '/mur/annonces';
export const HREF_MUR_PROGRAMMES = '/mur/programmes';
/** Les programmes marocains (0.38.1), à côté des français. */
export const HREF_MUR_PROGRAMMES_MA = '/mur/programmes-ma';
export const HREF_MUR_ARTICLES = '/mur/articles';
export const HREF_MUR_TUTORIELS = '/mur/tutoriels';
export const HREF_MUR_TEMOIGNAGES = '/mur/temoignages';
export const HREF_MUR_SUJETS = '/mur/sujets';
/** *Formulaires* (0.68) : un écran par catégorie, `/mur/formulaires/restauration`. */
export const HREF_MUR_FORMULAIRES = '/mur/formulaires';

const MATIERE = /^[a-z][a-z0-9_-]{0,40}$/;

/** Ce que désigne un chemin après `/mur` : l'écran, et ce qui y est ouvert. */
export function lireLeCheminDuMur(segments: readonly string[]): { base: string; id: string | null; entre: boolean } {
  const [ecran, a, b] = segments;
  const id = a ? decodeURIComponent(a) : null;
  if (ecran === 'annonces') return { base: HREF_MUR_ANNONCES, id, entre: false };
  if (ecran === 'programmes') return { base: HREF_MUR_PROGRAMMES, id, entre: false };
  if (ecran === 'programmes-ma') return { base: HREF_MUR_PROGRAMMES_MA, id: null, entre: false };
  if (ecran === 'articles') return { base: HREF_MUR_ARTICLES, id, entre: false };
  if (ecran === 'tutoriels') return { base: HREF_MUR_TUTORIELS, id, entre: false };
  if (ecran === 'sujets' && a && MATIERE.test(a)) return { base: `${HREF_MUR_SUJETS}/${a}`, id: b ? decodeURIComponent(b) : null, entre: false };
  if (ecran === 'formulaires' && a && MATIERE.test(a)) return { base: `${HREF_MUR_FORMULAIRES}/${a}`, id: null, entre: false };
  if (ecran === 'temoignages' && a && MATIERE.test(a)) return { base: `${HREF_MUR_TEMOIGNAGES}/${a}`, id: null, entre: b === 'planches' };
  return { base: '', id: null, entre: false };
}

/** La matière d'un écran des sujets de concours (0.64) ; nulle pour un autre écran. */
export function matiereDesSujets(base: string): string | null {
  return base.startsWith(`${HREF_MUR_SUJETS}/`) ? base.slice(HREF_MUR_SUJETS.length + 1) : null;
}

/** La catégorie d'un écran de *Formulaires* (0.68) ; nulle pour un autre écran. */
export function categorieDesFormulaires(base: string): string | null {
  return base.startsWith(`${HREF_MUR_FORMULAIRES}/`) ? base.slice(HREF_MUR_FORMULAIRES.length + 1) : null;
}

/** La matière d'un écran des témoignages ; nulle pour un autre écran. */
export function matiereDesTemoignages(base: string): string | null {
  return base.startsWith(`${HREF_MUR_TEMOIGNAGES}/`) ? base.slice(HREF_MUR_TEMOIGNAGES.length + 1) : null;
}

/**
 * **Une adresse d'avant le Mur, et la sienne aujourd'hui** — `null` pour une
 * adresse qui n'a pas changé. Le LMS les sert encore, pour toujours.
 */
export function adresseDuMur(cheminLms: string): string | null {
  const m = /^\/lms\/(annonces|blog|programmes|temoignages)(?:\/([^/?#]+))?(?:\/([^/?#]+))?\/?$/.exec(cheminLms);
  if (!m) return null;
  const [, ecran, a, b] = m;
  if (ecran === 'annonces') return a ? `${HREF_MUR_ANNONCES}/${a}` : HREF_MUR_ANNONCES;
  if (ecran === 'blog') return a ? `${HREF_MUR_ARTICLES}/${a}` : HREF_MUR_ARTICLES;
  if (ecran === 'programmes') return a ? `${HREF_MUR_PROGRAMMES}/${a}` : HREF_MUR_PROGRAMMES;
  // Les témoignages se rangeaient par année : toutes les planches sont des maths.
  return `${HREF_MUR_TEMOIGNAGES}/mathematiques${b === 'planches' ? '/planches' : ''}`;
}
