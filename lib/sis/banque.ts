/**
 * **La banque de planches, ses règles** (chantier 0.30) — pur : ni base, ni
 * Drive.
 *
 * Un fichier de la banque est un `.md` dont les planches sont les titres
 * `## Planche N`. Une planche est le texte qui suit son titre, jusqu'au titre
 * suivant de même niveau ou plus haut ; le titre ne se copie pas (la planche
 * de colle a déjà son en-tête). Rien ne se lit dans un bloc de code.
 *
 * L'inclusion s'écrit `![[Séries entières#Planche 3]]` ; elle **copie** le
 * texte, précédé de sa source en commentaire :
 * `<!-- banque: Séries entières#Planche 3 -->` (Sadik, 7 oct.).
 */
import { decouper } from '@/lib/sis/inclusions';

/** Les caractères qu'un nom de la banque ne porte pas : ils fermeraient le lien. */
const INTERDITS = /[[\]#|\n\r]/;
const NOM_MAX = 120;

/** Le nom d'un fichier de la banque : celui du `.md`, sans l'extension ; `null` s'il ne peut pas en être un. */
export function nomDeBanque(fichier: string): string | null {
  const nom = fichier.replace(/\.md$/i, '').replace(/\s+/g, ' ').trim();
  if (!nom || nom.length > NOM_MAX || INTERDITS.test(nom) || /[/\\]/.test(nom)) return null;
  return nom;
}

export interface PlancheDeBanque {
  numero: number;
  texte: string;
}

const TITRE = /^(#{1,6})\s+(.*?)\s*#*\s*$/;
const PLANCHE = /^Planche\s+(\d+)$/i;
const BARRIERE = /^\s*(```|~~~)/;

/** **Les planches d'un fichier**, dans l'ordre ; `doublons` : les numéros pris deux fois. */
export function lirePlanches(texte: string): { planches: PlancheDeBanque[]; doublons: number[] } {
  const planches: PlancheDeBanque[] = [];
  let courante: { numero: number; lignes: string[] } | null = null;
  let barriere: string | null = null;
  const fermer = () => {
    if (courante) planches.push({ numero: courante.numero, texte: courante.lignes.join('\n').replace(/^\s*\n/, '').trimEnd() });
    courante = null;
  };
  for (const ligne of texte.replace(/\r\n?/g, '\n').split('\n')) {
    const ouvre = BARRIERE.exec(ligne);
    if (barriere) {
      if (ouvre && ouvre[1] === barriere) barriere = null;
    } else if (ouvre) {
      barriere = ouvre[1];
    } else {
      const titre = TITRE.exec(ligne);
      if (titre && titre[1].length <= 2) {
        fermer();
        const numero = titre[1].length === 2 ? PLANCHE.exec(titre[2]) : null;
        if (numero) courante = { numero: Number(numero[1]), lignes: [] };
        continue;
      }
    }
    courante?.lignes.push(ligne);
  }
  fermer();
  const vus = new Set<number>();
  const doublons = new Set<number>();
  for (const p of planches) (vus.has(p.numero) ? doublons : vus).add(p.numero);
  return { planches, doublons: [...doublons] };
}

/** `![[Séries entières#Planche 3]]` — un lien vers la banque. */
const LIEN = /!\[\[([^\]#|\n]+?)#\s*Planche\s+(\d+)\s*\]\]/gi;

export interface LienDeBanque {
  /** Le lien tel qu'écrit. */
  brut: string;
  nom: string;
  numero: number;
}

/** Les liens vers la banque d'un texte, hors des blocs de code, dans l'ordre. */
export function liensDeBanque(markdown: string): LienDeBanque[] {
  const liens: LienDeBanque[] = [];
  horsDuCode(markdown, (ligne) => {
    for (const m of ligne.matchAll(LIEN)) liens.push({ brut: m[0], nom: m[1].trim(), numero: Number(m[2]) });
    return ligne;
  });
  return liens;
}

/** La clé d'une planche de la banque : `Séries entières#Planche 3`. */
export const cleDePlanche = (nom: string, numero: number) => `${nom}#Planche ${numero}`;

/**
 * **Remplace les liens par leur texte** — `copies` : par clé de planche, le
 * texte à copier ; un lien sans copie reste tel quel. Hors des blocs de code.
 */
export function remplacerLesLiens(markdown: string, copies: ReadonlyMap<string, string>): string {
  return horsDuCode(markdown, (ligne) =>
    ligne.replace(LIEN, (brut, nom: string, numero: string) => {
      const cle = cleDePlanche(nom.trim(), Number(numero));
      const texte = copies.get(cle);
      return texte === undefined ? brut : `<!-- banque: ${cle} -->\n${texte}`;
    })
  );
}

/** Les images qu'un texte inclut, parmi `connues` — ce qui entre au dépôt avec la planche. */
export function imagesIncluses(texte: string, connues: ReadonlySet<string>): string[] {
  return [...new Set(decouper(texte, connues).flatMap((p) => ('fichier' in p ? [p.fichier] : [])))];
}

/**
 * **Renomme les images d'un texte copié** — un nom déjà pris au dépôt de la
 * séance y devient `figure-2.png`, et le texte suit. Les trois formes :
 * `![[x]]`, `![[x#2]]`, `![légende](x)`.
 */
export function renommerLesImages(texte: string, renommages: ReadonlyMap<string, string>): string {
  if (!renommages.size) return texte;
  return horsDuCode(texte, (ligne) =>
    ligne
      .replace(/!\[\[([^\]#|\n]+?)(#\d+)?\]\]/g, (brut, nom: string, page = '') => {
        const neuf = renommages.get(nom.trim());
        return neuf ? `![[${neuf}${page}]]` : brut;
      })
      .replace(/!\[([^\]\n]*)\]\(([^)\s]+)\)/g, (brut, legende: string, cible: string) => {
        const neuf = renommages.get(decodeURIComponent(cible));
        return neuf ? `![${legende}](${encodeURI(neuf)})` : brut;
      })
  );
}

export type RefusDeBanque =
  | { code: 'nom_invalide' }
  | { code: 'aucune_planche' }
  | { code: 'planche_en_double'; numeros: number[] }
  | { code: 'images_manquantes'; noms: string[] }
  | { code: 'inclusion_de_banque' };

/**
 * **Un fichier qui peut entrer dans la banque** : un nom, au moins une
 * planche, aucun numéro pris deux fois, chaque image incluse déposée avec
 * lui, aucune inclusion d'une autre planche de la banque (pas pour
 * l'instant).
 */
export function refusDuFichier(fichier: string, texte: string, images: readonly string[]): RefusDeBanque | null {
  if (!nomDeBanque(fichier)) return { code: 'nom_invalide' };
  const { planches, doublons } = lirePlanches(texte);
  if (!planches.length) return { code: 'aucune_planche' };
  if (doublons.length) return { code: 'planche_en_double', numeros: doublons };
  if (liensDeBanque(texte).length) return { code: 'inclusion_de_banque' };
  const manquantes = [
    ...new Set(decouper(texte, new Set(images)).flatMap((p) => ('introuvable' in p ? [p.introuvable] : [])))
  ];
  if (manquantes.length) return { code: 'images_manquantes', noms: manquantes };
  return null;
}

/**
 * **Le texte sans ses sources** — ce qui se montre et se compose : le
 * commentaire `<!-- banque: … -->` reste dans la planche, jamais à l'écran ni
 * dans le PDF.
 */
export function sansSources(texte: string): string {
  // La ligne devient un saut de paragraphe : la planche copiée ne se colle pas au texte qui la précède.
  return texte.replace(/^[ \t]*<!-- banque: [^\n]*?-->[ \t]*$/gm, '');
}

/** Applique `f` à chaque ligne hors des blocs de code ; le reste se garde tel quel. */
function horsDuCode(texte: string, f: (ligne: string) => string): string {
  let barriere: string | null = null;
  return texte
    .split('\n')
    .map((ligne) => {
      const ouvre = BARRIERE.exec(ligne);
      if (barriere) {
        if (ouvre && ouvre[1] === barriere) barriere = null;
        return ligne;
      }
      if (ouvre) {
        barriere = ouvre[1];
        return ligne;
      }
      return f(ligne);
    })
    .join('\n');
}
