/**
 * **Le sens d'un texte, à son premier caractère fort** (6 nov. 2026) — un
 * paragraphe arabe se lit de droite à gauche, un paragraphe français de
 * gauche à droite. Les formules (`$…$`, `$$…$$`) n'en décident pas : une
 * phrase arabe qui commence par $f$ reste arabe, ce que `dir="auto"` ne sait
 * pas faire. Sans lettre, rien : le bloc garde le sens de son parent. Pur.
 */
const DROITE_A_GAUCHE = /[\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Syriac}\p{Script=Thaana}\p{Script=Nko}]/u;

export function sensDuTexte(texte: string): 'rtl' | 'ltr' | null {
  const lettre = texte.replace(/\$\$[\s\S]*?\$\$|\$[^$\n]*\$/g, ' ').match(/\p{L}/u)?.[0];
  if (!lettre) return null;
  return DROITE_A_GAUCHE.test(lettre) ? 'rtl' : 'ltr';
}
