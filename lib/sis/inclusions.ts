import { sansCommentaires } from '@/lib/sis/commentaires-html';
/**
 * **Les inclusions d'un énoncé** (chantier 0.22.9) — un fichier du dépôt de
 * la séance, appelé à sa place dans le Texte ou le Markdown :
 *
 * - `![[figure.png]]`, `![[sujet.pdf]]` (toutes les pages), `![[sujet.pdf#2]]` ;
 * - une taille, à la manière d'Obsidian (0.32.12) : `![[figure.png|300]]`,
 *   `![[figure.png|300x200]]`, en pixels ;
 * - la syntaxe Markdown standard, `![légende](figure.png)`, pour un nom du dépôt.
 *
 * Un nom ne se résout que dans le dépôt de la séance ; rien ne se charge
 * d'ailleurs. Ce qui ne se résout pas reste visible à sa place
 * (`introuvable`). Rien ne se lit dans un bloc de code : il montre ce qu'on
 * écrit.
 *
 * Pur : ni base, ni Drive, ni Typst.
 */

/** Les caractères qu'un nom de dépôt ne porte pas : ils fermeraient le lien. */
const INTERDITS = /[[\]#|\n\r]/g;
const NOM_MAX = 120;

/** **Le nom d'un fichier déposé** : nettoyé, et rendu unique dans la séance (`figure-2.png`). */
export function nomDeDepot(brut: string, existants: Iterable<string>): string {
  const pris = new Set(existants);
  const propre = brut.replace(/[/\\]/g, '-').replace(INTERDITS, '-').replace(/\s+/g, ' ').trim().slice(0, NOM_MAX) || 'fichier';
  if (!pris.has(propre)) return propre;
  const point = propre.lastIndexOf('.');
  const [base, ext] = point > 0 ? [propre.slice(0, point), propre.slice(point)] : [propre, ''];
  for (let n = 2; ; n++) {
    const essai = `${base}-${n}${ext}`;
    if (!pris.has(essai)) return essai;
  }
}

/** **La taille d'une inclusion**, en pixels (0.32.12) : la largeur, et la hauteur si on la donne. */
export interface Taille {
  largeur: number;
  hauteur: number | null;
}

/**
 * Ce qui suit le `|` d'une inclusion, lu comme Obsidian : `300`, `300x200`.
 * Autre chose — un alias — n'est pas une taille. Pur.
 */
export function lireLaTaille(brut: string | null | undefined): Taille | null {
  const m = /^\s*(\d{1,4})\s*(?:[x×]\s*(\d{1,4}))?\s*$/.exec(brut ?? '');
  if (!m || Number(m[1]) === 0) return null;
  return { largeur: Number(m[1]), hauteur: m[2] ? Number(m[2]) || null : null };
}

/** Une pièce de l'énoncé : du texte, un fichier du dépôt (une page d'un PDF, `#2` ; nulle : toutes ; sa taille), un nom inconnu. */
export type Piece = { texte: string } | { fichier: string; page: number | null; taille?: Taille | null } | { introuvable: string };

/** `![[nom]]`, `![[nom#2]]`, `![[nom|300]]`, `![[nom#2|300x200]]`. */
const SAUVAGE = /!\[\[([^\]#|\n]+?)(?:#(\d+))?(?:\|([^\]\n]*))?\]\]/g;
const STANDARD = /!\[([^\]\n]*)\]\(([^)\s]+)\)/g;
/** `![[Séries entières#Planche 3]]` : un lien vers la banque (0.30), que l'enregistrement remplace. Resté là, il est introuvable. */
const BANQUE = /!\[\[([^\]#|\n]+?)#\s*Planche\s+(\d+)\s*\]\]/gi;

/**
 * **L'énoncé, en pièces** : le texte, et chaque inclusion à sa place.
 * `connus` : les noms du dépôt de la séance.
 */
export function decouper(source: string, connus: ReadonlySet<string>): Piece[] {
  // Ce qu'un commentaire HTML tient n'est pas de l'énoncé : ni texte, ni fichier (6 nov.).
  const markdown = sansCommentaires(source);
  const pieces: Piece[] = [];
  let tampon = '';
  const vider = () => {
    if (tampon.trim()) pieces.push({ texte: tampon });
    tampon = '';
  };

  let barriere: string | null = null;
  const lignes = markdown.split('\n');
  for (const [i, ligne] of lignes.entries()) {
    // Le texte se garde tel qu'écrit : un saut entre deux lignes, pas après la dernière.
    const saut = i < lignes.length - 1 ? '\n' : '';
    // Un bloc de code (``` ou ~~~) se garde tel quel.
    const ouvre = /^\s*(```|~~~)/.exec(ligne);
    if (barriere) {
      tampon += `${ligne}${saut}`;
      if (ouvre && ouvre[1] === barriere) barriere = null;
      continue;
    }
    if (ouvre) {
      barriere = ouvre[1];
      tampon += `${ligne}${saut}`;
      continue;
    }

    // Les inclusions de la ligne, dans l'ordre où elles paraissent.
    const trouvees: Array<{ debut: number; fin: number; piece: Piece }> = [];
    for (const m of ligne.matchAll(SAUVAGE)) {
      const nom = m[1].trim();
      const page = m[2] ? Number(m[2]) : null;
      const taille = lireLaTaille(m[3]);
      trouvees.push({ debut: m.index!, fin: m.index! + m[0].length, piece: connus.has(nom) ? { fichier: nom, page, ...(taille ? { taille } : {}) } : { introuvable: nom } });
    }
    for (const m of ligne.matchAll(STANDARD)) {
      if (trouvees.some((t) => m.index! >= t.debut && m.index! < t.fin)) continue;
      const cible = decodeURIComponent(m[2].trim());
      trouvees.push({ debut: m.index!, fin: m.index! + m[0].length, piece: connus.has(cible) ? { fichier: cible, page: null } : { introuvable: cible } });
    }
    for (const m of ligne.matchAll(BANQUE)) {
      trouvees.push({ debut: m.index!, fin: m.index! + m[0].length, piece: { introuvable: `${m[1].trim()}#Planche ${m[2]}` } });
    }
    if (!trouvees.length) {
      tampon += `${ligne}${saut}`;
      continue;
    }
    trouvees.sort((a, b) => a.debut - b.debut);
    let curseur = 0;
    for (const t of trouvees) {
      tampon += ligne.slice(curseur, t.debut);
      // Une inclusion est un bloc : le texte qui la précède se ferme.
      vider();
      pieces.push(t.piece);
      curseur = t.fin;
    }
    tampon += `${ligne.slice(curseur)}${saut}`;
  }
  vider();
  return pieces;
}

/** Les noms qu'un énoncé inclut et que le dépôt connaît — ce qu'on partage à l'élève, ce qu'on compte. */
export function nomsInclus(markdown: string, connus: ReadonlySet<string>): string[] {
  return [...new Set(decouper(markdown, connus).flatMap((p) => ('fichier' in p ? [p.fichier] : [])))];
}

/**
 * **Ce que l'énoncé montre de chaque fichier** (0.22.13) : les pages citées,
 * dans l'ordre, ou `null` — le fichier entier — dès qu'une inclusion n'en
 * désigne aucune. Pur.
 */
export function pagesCitees(markdown: string, connus: ReadonlySet<string>): Map<string, number[] | null> {
  const cites = new Map<string, number[] | null>();
  for (const p of decouper(markdown, connus)) {
    if (!('fichier' in p)) continue;
    const avant = cites.get(p.fichier);
    if (avant === null) continue;
    if (p.page === null) cites.set(p.fichier, null);
    else cites.set(p.fichier, avant?.includes(p.page) ? avant : [...(avant ?? []), p.page]);
  }
  return cites;
}
