import { separerEntete } from '@/lib/lms/entete';

/**
 * **Le projet en plusieurs pages** (chantier 0.32.15, lot 1) — un document
 * racine dont l'en-tête YAML déclare le sommaire, et les documents qu'il
 * nomme. La syntaxe est celle d'azprose (`src/lib/toc-declared.ts`) :
 *
 * - `sommaire:` (synonyme `toc:`) — la liste ordonnée des pages : une chaîne
 *   (nom ou chemin relatif à la racine, `.md` facultatif), ou
 *   `{ fichier, titre }` ; une entrée peut porter son propre `sommaire:` ;
 * - `parent:` — côté page, une seule page parente, pour remonter jusqu'à la
 *   racine.
 *
 * **Aucune déduction** : l'architecture est ce que l'auteur déclare. Les
 * garde-fous d'azprose : profondeur 8, anti-cycle, entrée introuvable
 * montrée comme telle — rien ne lève.
 *
 * Pur : la lecture des fichiers est injectée — serveur et navigateur.
 */

export const PROFONDEUR_MAX = 8;

/** Une entrée telle que l'en-tête la déclare. */
export interface EntreeDeSommaire {
  fichier: string;
  titre: string | null;
  enfants: EntreeDeSommaire[];
}

/** Une page de l'arbre du projet. */
export interface PageDuProjet {
  /** Le chemin, relatif au dossier de la racine, sans `.md` : `annexes/rappels`. */
  chemin: string;
  /** Le titre déclaré, sinon le premier `# Titre` de la page, sinon son nom. */
  titre: string;
  /** Faux pour une entrée qui ne mène à aucun document du projet. */
  trouvee: boolean;
  enfants: PageDuProjet[];
}

export interface Projet {
  /** La racine : `chemin` vide. */
  racine: PageDuProjet;
  /** Les pages dans l'ordre de lecture — la racine d'abord, puis le sommaire en profondeur. */
  ordre: PageDuProjet[];
}

/** Ce que le projet sait lire : le texte d'un chemin (relatif au dossier de la racine), nul s'il n'existe pas. */
export interface LecteurDeProjet {
  lire: (chemin: string) => Promise<string | null>;
  /** Tous les documents du dossier de la racine et de ses sous-dossiers, par chemin : la résolution par nom seul. */
  documents: () => Promise<string[]>;
}

const sansExtension = (c: string) => c.replace(/\.md$/i, '');
const nomDe = (c: string) => c.split('/').pop() ?? c;
const dossierDe = (c: string) => (c.includes('/') ? c.slice(0, c.lastIndexOf('/')) : '');

/**
 * **Un chemin, normalisé** : sans `./`, sans `.md`, sans barre de tête ; nul
 * s'il sort du dossier de la racine (`..` au-delà) ou est vide. Pur.
 */
export function normaliser(chemin: string, depuis = ''): string | null {
  const brut = sansExtension(chemin.trim().replace(/\\/g, '/'));
  if (!brut) return null;
  const parts: string[] = [];
  for (const p of `${brut.startsWith('/') ? '' : depuis}/${brut}`.split('/')) {
    if (!p || p === '.') continue;
    if (p === '..') {
      if (!parts.length) return null;
      parts.pop();
    } else parts.push(p);
  }
  return parts.length ? parts.join('/') : null;
}

/** Les entrées d'un `sommaire:` (ou `toc:`) — ce qui ne se lit pas est ignoré. Pur. */
export function lireLeSommaire(donnees: Record<string, unknown> | null | undefined): EntreeDeSommaire[] {
  const liste = donnees?.sommaire ?? donnees?.toc;
  if (!Array.isArray(liste)) return [];
  return liste.flatMap((e): EntreeDeSommaire[] => {
    if (typeof e === 'string' && e.trim()) return [{ fichier: e.trim(), titre: null, enfants: [] }];
    if (e && typeof e === 'object' && !Array.isArray(e)) {
      const o = e as Record<string, unknown>;
      const fichier = typeof o.fichier === 'string' ? o.fichier : typeof o.file === 'string' ? o.file : '';
      if (!fichier.trim()) return [];
      const titre = typeof o.titre === 'string' ? o.titre : typeof o.title === 'string' ? o.title : null;
      return [{ fichier: fichier.trim(), titre: titre?.trim() || null, enfants: lireLeSommaire(o) }];
    }
    return [];
  });
}

/** Le `parent:` déclaré, s'il en est un. Pur. */
export function parentDeclare(donnees: Record<string, unknown> | null | undefined): string | null {
  const p = donnees?.parent;
  return typeof p === 'string' && p.trim() ? p.trim() : null;
}

/** Le premier titre de niveau 1 du corps, hors blocs de code. Pur. */
export function premierTitre(texte: string): string | null {
  let dansCode = false;
  for (const ligne of separerEntete(texte).corps.split('\n')) {
    if (/^\s*(```|~~~)/.test(ligne)) dansCode = !dansCode;
    if (dansCode) continue;
    const m = /^#\s+(.+?)\s*#*\s*$/.exec(ligne);
    if (m) return m[1];
  }
  return null;
}

/** Un document déclare-t-il un projet ? Pur. */
export const estUneRacine = (texte: string): boolean => lireLeSommaire(separerEntete(texte).entete?.donnees).length > 0;

/**
 * **La résolution d'une entrée** : le chemin relatif au dossier où elle est
 * écrite, sinon le seul document du projet qui porte ce nom. Nul sinon — ou
 * si deux documents portent ce nom : on ne devine pas.
 */
function resoudre(entree: string, depuis: string, documents: Set<string>, parNom: Map<string, string[]>): string | null {
  const relatif = normaliser(entree, depuis);
  if (relatif && documents.has(relatif)) return relatif;
  const depuisRacine = normaliser(entree);
  if (depuisRacine && documents.has(depuisRacine)) return depuisRacine;
  const memes = parNom.get(nomDe(sansExtension(entree.trim())).toLowerCase()) ?? [];
  return memes.length === 1 ? memes[0] : null;
}

/**
 * **L'arbre du projet**, depuis sa racine (`chemin` vide) : chaque entrée
 * résolue, titrée, ses enfants à la suite. Une page déjà vue (un cycle) ou
 * trop profonde n'est pas redescendue.
 */
export async function arbreDuProjet(texteDeLaRacine: string, lecteur: LecteurDeProjet, profondeurMax = PROFONDEUR_MAX): Promise<Projet> {
  const documents = new Set((await lecteur.documents()).map((d) => sansExtension(d)));
  const parNom = new Map<string, string[]>();
  for (const d of documents) {
    const cle = nomDe(d).toLowerCase();
    parNom.set(cle, [...(parNom.get(cle) ?? []), d]);
  }
  const vus = new Set<string>(['']);
  const ordre: PageDuProjet[] = [];

  const descendre = async (entrees: EntreeDeSommaire[], depuis: string, profondeur: number): Promise<PageDuProjet[]> => {
    const pages: PageDuProjet[] = [];
    for (const e of entrees) {
      const chemin = resoudre(e.fichier, depuis, documents, parNom);
      // Une entrée introuvable se montre comme telle ; une page déjà dans l'arbre (un cycle, un doublon) n'y revient pas.
      if (!chemin) {
        pages.push({ chemin: normaliser(e.fichier, depuis) ?? e.fichier, titre: e.titre ?? nomDe(sansExtension(e.fichier)), trouvee: false, enfants: [] });
        continue;
      }
      if (vus.has(chemin)) continue;
      vus.add(chemin);
      const texte = await lecteur.lire(chemin);
      const page: PageDuProjet = { chemin, titre: e.titre ?? (texte && premierTitre(texte)) ?? nomDe(chemin), trouvee: texte !== null, enfants: [] };
      ordre.push(page);
      pages.push(page);
      if (texte === null || profondeur >= profondeurMax) continue;
      // Le sommaire de l'entrée dans la racine, et celui que la page déclare elle-même.
      const siens = [...e.enfants, ...lireLeSommaire(separerEntete(texte).entete?.donnees)];
      page.enfants = await descendre(siens, dossierDe(chemin), profondeur + 1);
    }
    return pages;
  };

  const racine: PageDuProjet = { chemin: '', titre: premierTitre(texteDeLaRacine) ?? '', trouvee: true, enfants: [] };
  ordre.push(racine);
  racine.enfants = await descendre(lireLeSommaire(separerEntete(texteDeLaRacine).entete?.donnees), '', 1);
  return { racine, ordre };
}

/**
 * **La racine d'une page ouverte seule** : la remontée par `parent:` (chemins
 * relatifs au dossier de la page), jusqu'à une page sans parent, ou qui
 * déclare un sommaire. Rend le chemin de la racine, relatif au dossier de
 * la page de départ ; nul si la page est elle-même la racine, ou si rien ne
 * remonte.
 */
export async function remonterALaRacine(
  texte: string,
  lire: (chemin: string) => Promise<string | null>,
  profondeurMax = PROFONDEUR_MAX
): Promise<string | null> {
  let courant = '';
  let source = texte;
  const vus = new Set<string>(['']);
  for (let i = 0; i < profondeurMax; i++) {
    const parent = parentDeclare(separerEntete(source).entete?.donnees);
    if (!parent) break;
    const chemin = normaliser(parent, dossierDe(courant));
    if (chemin === null || vus.has(chemin)) break;
    const lu = await lire(chemin);
    if (lu === null) break;
    vus.add(chemin);
    courant = chemin;
    source = lu;
  }
  return courant || null;
}

/** Une page, cherchée dans l'arbre. Pur. */
export function pageDuProjet(projet: Projet, chemin: string): PageDuProjet | null {
  return projet.ordre.find((p) => p.chemin === chemin) ?? null;
}

/**
 * **Un lien `[[cible]]` d'une page**, résolu dans le projet : le chemin de la
 * page (vide pour la racine), nul s'il n'y mène pas. Pur.
 */
export function cibleDansLeProjet(projet: Projet, cible: string, depuis: string, nomDeLaRacine?: string): string | null {
  const brut = sansExtension(cible.trim());
  if (nomDeLaRacine && nomDe(brut).toLowerCase() === sansExtension(nomDeLaRacine).toLowerCase() && !brut.includes('/')) return '';
  const relatif = normaliser(brut, dossierDe(depuis));
  if (relatif !== null && projet.ordre.some((p) => p.chemin === relatif)) return relatif;
  const depuisRacine = normaliser(brut);
  if (depuisRacine !== null && projet.ordre.some((p) => p.chemin === depuisRacine)) return depuisRacine;
  const memes = projet.ordre.filter((p) => p.chemin && nomDe(p.chemin).toLowerCase() === nomDe(brut).toLowerCase());
  return memes.length === 1 ? memes[0].chemin : null;
}

/**
 * **Les liens de page, en texte** (lot 4) : là où l'on ne navigue pas — le
 * PDF —, `[[page|libellé]]` se lit comme son libellé, `[[page]]` comme le
 * titre de la page (ou son nom). Les inclusions `![[…]]` restent. Pur.
 */
export function liensDePageEnTexte(texte: string, titreDe: (cible: string) => string | null = () => null): string {
  return texte.replace(/(^|[^!])\[\[([^\]|\n]+?)(?:\|([^\]\n]+))?\]\]/g, (_, avant: string, cible: string, libelle?: string) => {
    if (libelle?.trim()) return `${avant}${libelle.trim()}`;
    const [page, ancre] = cible.split('#');
    return `${avant}${(page.trim() && titreDe(page.trim())) || page.trim() || ancre?.trim() || cible}`;
  });
}
