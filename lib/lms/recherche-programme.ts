/**
 * **Chercher dans un programme** (chantier 0.25.1) — ce que le champ du
 * contenu propose à la frappe. Pur : la même recherche au navigateur et dans
 * les épreuves.
 *
 * La frappe se compare sans accents ni casse, et sans le LaTeX : « groupe
 * monogene » trouve « Groupe monogène, groupe cyclique. », « Z/nZ » trouve
 * « Anneau $\mathbb{Z}/n\mathbb{Z}$ ». Chaque mot tapé doit se trouver dans
 * la notion, ou dans son chapitre et son paragraphe — taper le chapitre
 * suffit à en voir les notions.
 */
export interface EntreeCherchee {
  texte: string;
  chemin: string[];
  genre: 'titre' | 'notion';
}

/** Sans accents, sans casse, sans commandes LaTeX ni ponctuation de formule. */
export function normaliser(texte: string): string {
  return texte
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\\(mathbb|mathcal|mathrm|mathbf|operatorname|text)\{([^}]*)\}/g, '$2')
    .replace(/\\[a-zA-Z]+/g, ' ')
    .replace(/[$^_{}\\]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9/+*=<>-]+/g, ' ')
    .trim();
}

/**
 * **Les propositions pour une frappe**, les meilleures d'abord : les titres
 * avant les notions (on note souvent un chapitre), ce qui commence par la
 * frappe avant ce qui la contient, le plus court avant le plus long.
 */
export function proposer<T extends EntreeCherchee>(entrees: T[], frappe: string, combien = 8): T[] {
  const mots = normaliser(frappe).split(' ').filter(Boolean);
  if (!mots.length) return [];
  const tete = mots.join(' ');
  const notes: Array<{ e: T; note: number }> = [];
  for (const e of entrees) {
    const texte = normaliser(e.texte);
    const contexte = `${texte} ${normaliser(e.chemin.join(' '))}`;
    if (!mots.every((m) => contexte.includes(m))) continue;
    let note = 0;
    if (e.genre === 'titre') note += 30;
    if (texte.startsWith(tete)) note += 20;
    else if (mots.every((m) => texte.includes(m))) note += 10;
    note -= Math.min(texte.length, 400) / 40;
    notes.push({ e, note });
  }
  return notes.sort((a, b) => b.note - a.note).slice(0, combien).map((x) => x.e);
}
