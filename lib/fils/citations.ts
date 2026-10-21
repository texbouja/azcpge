/**
 * **Les citations d'un message** (chantier 0.23.1) — `@` suivi de
 * l'identifiant d'une personne, la partie de son adresse avant `@` :
 * `@aitfares.adam`. C'est ce que l'auteur a écrit, et ce que garde la
 * base ; le nom se compose à l'affichage. Pur.
 *
 * Une adresse courriel (`x@mpstar.ma`) n'est pas une citation : le `@` doit
 * ouvrir le mot.
 */
export const CITATION = /(?<![\p{L}\p{N}._@-])@([a-z0-9](?:[a-z0-9._-]*[a-z0-9])?)/giu;

/** Les identifiants cités, une fois chacun, en minuscules. */
export function clesCitees(texte: string): string[] {
  return [...new Set([...texte.matchAll(CITATION)].map((m) => m[1].toLowerCase()))];
}

/** Un texte découpé pour l'affichage : du texte, et les citations qu'on sait nommer. */
export type Morceau = { texte: string } | { cle: string; nom: string };

export function decouper(texte: string, noms: Readonly<Record<string, string>>): Morceau[] {
  const morceaux: Morceau[] = [];
  let depuis = 0;
  for (const m of texte.matchAll(CITATION)) {
    const nom = noms[m[1].toLowerCase()];
    if (!nom) continue;
    if (m.index > depuis) morceaux.push({ texte: texte.slice(depuis, m.index) });
    morceaux.push({ cle: m[1].toLowerCase(), nom });
    depuis = m.index + m[0].length;
  }
  if (depuis < texte.length) morceaux.push({ texte: texte.slice(depuis) });
  return morceaux;
}

/**
 * **Le mot qu'on est en train de citer** — `@` puis des lettres juste avant
 * le curseur, ou rien. Rend où il commence, pour le remplacer.
 */
export function citationEnCours(avantLeCurseur: string): { debut: number; frappe: string } | null {
  const m = /(?:^|[\s(])@([\p{L}\p{N}._-]{0,40})$/u.exec(avantLeCurseur);
  if (!m) return null;
  return { debut: avantLeCurseur.length - m[1].length - 1, frappe: m[1] };
}
