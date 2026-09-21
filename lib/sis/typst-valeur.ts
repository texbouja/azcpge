/**
 * **Écrire une valeur en littéral Typst.**
 *
 * Le bulletin se compose en passant sa **source** à Typst sur l'entrée
 * standard, données comprises. C'est un choix contraint : `--input` plafonne
 * à la limite Linux d'un argument — **128 Ko** mesurés sur la version posée —
 * et une classe entière la dépasserait. L'échec serait un `E2BIG` du noyau,
 * au moment précis où l'on compose les bulletins du trimestre.
 *
 * La source, elle, n'a pas de limite : 1,3 Mo passent sans broncher.
 *
 * **Pourquoi un littéral plutôt que du JSON.** Typst sait décoder du JSON,
 * mais il faudrait alors écrire ce JSON **dans une chaîne Typst**, donc
 * l'échapper deux fois — et les deux syntaxes divergent précisément là où ça
 * compte : JSON écrit `\uXXXX`, Typst veut `\u{XXXX}`. Une appréciation
 * contenant un caractère de contrôle produirait une source que Typst refuse,
 * et le refus tomberait à la composition. On écrit donc le littéral
 * directement, avec **un seul** jeu de règles d'échappement.
 *
 * Éprouvé contre la version posée (0.15.1) : `\\`, `\"`, `\n`, `\u{…}`.
 */

/** Ce qu'on sait écrire. `undefined` et `null` deviennent `none`. */
export type Valeur =
  | string
  | number
  | boolean
  | null
  | undefined
  | Valeur[]
  | { [cle: string]: Valeur };

/**
 * **Une chaîne Typst.**
 *
 * Trois échappements obligatoires — la barre oblique, le guillemet, et les
 * caractères de contrôle. Le reste passe **tel quel**, en UTF-8 : accents,
 * guillemets typographiques, tirets cadratins. Les échapper alourdirait la
 * source sans rien protéger.
 */
export function chaineTypst(texte: string): string {
  let sortie = '"';

  for (const caractere of texte) {
    const point = caractere.codePointAt(0)!;

    if (caractere === '\\') sortie += '\\\\';
    else if (caractere === '"') sortie += '\\"';
    else if (caractere === '\n') sortie += '\\n';
    else if (caractere === '\r') sortie += '\\r';
    else if (caractere === '\t') sortie += '\\t';
    // Tout autre caractère de contrôle : la forme `\u{…}` de Typst, qui n'est
    // pas celle de JSON. C'est l'écart qui interdit le passage par du JSON.
    else if (point < 0x20 || point === 0x7f) sortie += `\\u{${point.toString(16)}}`;
    else sortie += caractere;
  }

  return sortie + '"';
}

/**
 * **Une valeur quelconque, en littéral Typst.**
 *
 * `none` pour ce qui n'existe pas — et c'est bien `none`, pas zéro ni chaîne
 * vide : une moyenne absente n'est pas une moyenne nulle (règle 5), et le
 * gabarit doit pouvoir faire la différence.
 *
 * **Un nombre non fini ne s'écrit pas.** `NaN` n'a pas de littéral Typst, et
 * en produire un donnerait une source que le compilateur refuse — loin de
 * l'endroit où le défaut est né. On refuse ici, où l'on sait encore quoi
 * dire.
 */
export function valeurTypst(valeur: Valeur): string {
  if (valeur === null || valeur === undefined) return 'none';
  if (typeof valeur === 'boolean') return valeur ? 'true' : 'false';

  if (typeof valeur === 'number') {
    if (!Number.isFinite(valeur)) throw new ValeurIncomposable(valeur);
    return String(valeur);
  }

  if (typeof valeur === 'string') return chaineTypst(valeur);

  if (Array.isArray(valeur)) {
    // Typst distingue `()` (vide) de `(x,)` (un seul élément) : sans la
    // virgule finale, `(x)` est une parenthèse, pas un tableau.
    if (valeur.length === 0) return '()';
    if (valeur.length === 1) return `(${valeurTypst(valeur[0])},)`;
    return `(${valeur.map(valeurTypst).join(', ')})`;
  }

  const paires = Object.entries(valeur);
  // Un dictionnaire vide s'écrit `(:)` — `()` serait un tableau vide.
  if (paires.length === 0) return '(:)';

  return `(${paires.map(([cle, v]) => `${cleTypst(cle)}: ${valeurTypst(v)}`).join(', ')})`;
}

/**
 * **Une clé de dictionnaire.**
 *
 * Un identifiant nu quand il en a la forme, une chaîne sinon. Typst accepte
 * les deux, et la chaîne couvre tout — y compris une clé qui commence par un
 * chiffre, ce qu'un identifiant ne peut pas.
 */
function cleTypst(cle: string): string {
  return /^[A-Za-z_][A-Za-z0-9_-]*$/.test(cle) ? cle : chaineTypst(cle);
}

export class ValeurIncomposable extends Error {
  constructor(readonly valeur: number) {
    super(`Un nombre non fini ne s’écrit pas en Typst : ${valeur}`);
    this.name = 'ValeurIncomposable';
  }
}
