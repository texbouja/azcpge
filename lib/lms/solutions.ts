/**
 * **Les solutions d'un document publié** (Sadik, 20 nov. 2026) — un sujet
 * s'écrit une fois, solutions comprises, dans des encadrés `> [!solution]` ;
 * la publication dit si ses lecteurs les voient. Quand elle les cache, le
 * texte servi n'en porte plus rien : le filtre passe **sur le serveur**,
 * avant la réponse, et rien de la solution n'atteint le navigateur.
 *
 * Pur, ligne à ligne, pour suivre le Markdown tel que le rendu le lit :
 * l'encadré va jusqu'à la première ligne qui sort de sa citation — une ligne
 * vide hors de la citation, ou une ligne moins profonde qui ouvre un autre
 * bloc. Une ligne de paragraphe collée à l'encadré, sans `>`, en fait encore
 * partie (la continuation paresseuse de CommonMark) : elle part avec lui.
 * Un bloc de code clôturé hors citation est laissé tel quel — un tutoriel
 * peut y montrer un encadré.
 */

const PREFIXE = /^[ \t]{0,3}((?:>[ \t]?)*)/;
const SOLUTION = /^[ \t]{0,3}((?:>[ \t]?)*)>[ \t]?\[!solution\][+-]?(?:[ \t]|$)/i;
const CLOTURE = /^[ \t]{0,3}(`{3,}|~{3,})/;
/** Ce qui, en tête de ligne, ouvre un bloc : une telle ligne ne continue pas un paragraphe. */
const OUVRE_UN_BLOC = /^[ \t]{0,3}(?:#{1,6}(?:[ \t]|$)|[-*+][ \t]|\d{1,9}[.)][ \t]|`{3,}|~{3,}|\$\$|<|\||(?:[-*_][ \t]*){3,}$)/;

const profondeur = (ligne: string): number => (PREFIXE.exec(ligne)?.[1].match(/>/g) ?? []).length;
const vide = (ligne: string, p: number): boolean => ligne.replace(PREFIXE, '').trim() === '' && profondeur(ligne) === p;

export function sansLesSolutions(texte: string): string {
  const lignes = texte.split(/\r?\n/);
  const gardees: string[] = [];
  let cloture: string | null = null;
  for (let i = 0; i < lignes.length; i++) {
    const ligne = lignes[i];
    // Un bloc de code hors citation : rien ne s'y lit comme un encadré.
    const c = profondeur(ligne) === 0 ? CLOTURE.exec(ligne) : null;
    if (cloture) {
      gardees.push(ligne);
      if (c && c[1][0] === cloture[0] && c[1].length >= cloture.length && ligne.trim() === c[1]) cloture = null;
      continue;
    }
    if (c) {
      cloture = c[1];
      gardees.push(ligne);
      continue;
    }
    const debut = SOLUTION.exec(ligne);
    if (!debut) {
      gardees.push(ligne);
      continue;
    }
    // L'encadré est à la profondeur de son `>` : tout ce qui est au moins aussi profond lui appartient.
    const p = (debut[1].match(/>/g) ?? []).length + 1;
    let precedenteVide = false;
    while (i + 1 < lignes.length) {
      const suivante = lignes[i + 1];
      const q = profondeur(suivante);
      if (q >= p) {
        precedenteVide = vide(suivante, q);
        i++;
        continue;
      }
      const blanche = suivante.replace(PREFIXE, '').trim() === '';
      // La continuation paresseuse : du texte collé, qui n'ouvre pas d'autre bloc.
      if (!blanche && !precedenteVide && !OUVRE_UN_BLOC.test(suivante.replace(PREFIXE, ''))) {
        i++;
        continue;
      }
      break;
    }
  }
  return gardees.join('\n');
}

/** Le texte qu'un lecteur reçoit : entier, ou sans ses solutions. */
export const texteServi = (texte: string, solutions: boolean): string => (solutions ? texte : sansLesSolutions(texte));
