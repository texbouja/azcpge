import MarkdownIt from 'markdown-it';
import { sensDuTexte } from '@/lib/sis/sens-du-texte';

/**
 * **Un Markdown, coupé là où son sens d'écriture change** (6 nov. 2026) —
 * pour Typst, qui compose de droite à gauche un paragraphe dont le texte est
 * `dir: rtl`, mais reçoit de cmarker un énoncé d'un seul tenant. Chaque bloc
 * de premier niveau (paragraphe, titre, liste, citation, tableau, code) prend
 * le sens de sa première lettre, formules exclues (`sensDuTexte`) ; un bloc
 * sans lettre suit celui qui le précède. Les blocs voisins de même sens
 * restent ensemble : un texte tout en français sort d'une pièce, tel quel.
 * Les lignes se gardent toutes, dans l'ordre. Pur.
 */
export interface BlocOriente {
  texte: string;
  sens: 'rtl' | 'ltr' | null;
}

const DROITE_A_GAUCHE = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;
const md = new MarkdownIt({ html: true });

export function blocsParSens(markdown: string): BlocOriente[] {
  // Rien d'écrit de droite à gauche : une seule pièce, comme avant.
  if (!DROITE_A_GAUCHE.test(markdown)) return [{ texte: markdown, sens: null }];
  const lignes = markdown.split('\n');
  const debuts: Array<{ ligne: number; sens: 'rtl' | 'ltr' | null }> = [];
  for (const j of md.parse(markdown, {})) {
    if (j.level !== 0 || j.nesting === -1 || !j.map) continue;
    const [debut, fin] = j.map;
    debuts.push({ ligne: debut, sens: sensDuTexte(lignes.slice(debut, fin).join('\n')) });
  }
  if (!debuts.length) return [{ texte: markdown, sens: sensDuTexte(markdown) }];

  // Un groupe par suite de blocs de même sens ; il court jusqu'au groupe suivant.
  const groupes: Array<{ ligne: number; sens: 'rtl' | 'ltr' | null }> = [];
  for (const b of debuts) {
    const dernier = groupes[groupes.length - 1];
    if (dernier && (b.sens === null || b.sens === dernier.sens)) continue;
    if (dernier && dernier.sens === null) dernier.sens = b.sens;
    else groupes.push({ ...b, ligne: groupes.length ? b.ligne : 0 });
  }
  return groupes.map((g, i) => ({ texte: lignes.slice(g.ligne, groupes[i + 1]?.ligne ?? lignes.length).join('\n'), sens: g.sens }));
}
