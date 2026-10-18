/**
 * **Le lexique LaTeX du convertisseur cpgekit** (chantier 0.64, lot 4) — ce
 * qu'il faut de TeX pour lire un sujet : des jetons, et un flux qui sait
 * lire un groupe, un argument optionnel, un délimiteur. Pas un compilateur :
 * aucune macro ne se développe ici.
 *
 * Pur.
 */
export type Jeton =
  /** Une séquence de contrôle : `\frac` → `frac`, `\\` → `\`, `\{` → `{`. */
  | { k: 'cs'; v: string }
  /** Un caractère. */
  | { k: 'ch'; v: string }
  /** Des espaces, un saut de ligne simple. */
  | { k: 'sp' }
  /** Une ligne vide : un paragraphe. */
  | { k: 'par' };

const LETTRE = /[A-Za-z@]/;

/** **Les jetons d'un texte** : commentaires retirés, espaces après un mot de contrôle avalés. Pur. */
export function jetons(source: string): Jeton[] {
  const s = source.replace(/\r\n?/g, '\n');
  const out: Jeton[] = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === '%') {
      // Le commentaire, et la fin de sa ligne : TeX la mange.
      while (i < s.length && s[i] !== '\n') i++;
      i++;
      while (i < s.length && (s[i] === ' ' || s[i] === '\t')) i++;
      continue;
    }
    if (c === '\\') {
      const d = s[i + 1];
      if (d === undefined) break;
      if (LETTRE.test(d)) {
        let j = i + 1;
        while (j < s.length && LETTRE.test(s[j])) j++;
        out.push({ k: 'cs', v: s.slice(i + 1, j) });
        // Les espaces après un mot de contrôle ne comptent pas — un saut de ligne simple non plus.
        let n = 0;
        while (j < s.length && (s[j] === ' ' || s[j] === '\t' || (s[j] === '\n' && n++ === 0 && !/^\n[ \t]*\n/.test(s.slice(j))))) j++;
        i = j;
        continue;
      }
      // `\` suivi d'un blanc : une espace de contrôle, `\ `.
      out.push({ k: 'cs', v: /\s/.test(d) ? ' ' : d });
      i += 2;
      continue;
    }
    if (c === ' ' || c === '\t' || c === '\n') {
      let j = i;
      let lignes = 0;
      while (j < s.length && (s[j] === ' ' || s[j] === '\t' || s[j] === '\n')) {
        if (s[j] === '\n') lignes++;
        j++;
      }
      out.push(lignes >= 2 ? { k: 'par' } : { k: 'sp' });
      i = j;
      continue;
    }
    out.push({ k: 'ch', v: c });
    i++;
  }
  return out;
}

export const estCs = (j: Jeton | undefined, v?: string): j is { k: 'cs'; v: string } => !!j && j.k === 'cs' && (v === undefined || j.v === v);
export const estCh = (j: Jeton | undefined, v?: string): j is { k: 'ch'; v: string } => !!j && j.k === 'ch' && (v === undefined || j.v === v);
export const estBlanc = (j: Jeton | undefined) => !!j && (j.k === 'sp' || j.k === 'par');

/** **Les jetons, rendus au texte** : une espace après un mot de contrôle suivi d'une lettre. Pur. */
export function enTexte(js: readonly Jeton[]): string {
  let out = '';
  js.forEach((j, n) => {
    if (j.k === 'cs') {
      out += `\\${j.v}`;
      const suivant = js[n + 1];
      if (LETTRE.test(j.v) && suivant?.k === 'ch' && /[A-Za-z0-9]/.test(suivant.v)) out += ' ';
    } else if (j.k === 'ch') out += j.v;
    else out += j.k === 'par' ? '\n\n' : ' ';
  });
  return out;
}

/** **Un flux de jetons**, lu d'un bout à l'autre. */
export class Flux {
  i = 0;
  constructor(readonly js: readonly Jeton[]) {}

  get fini() {
    return this.i >= this.js.length;
  }
  voir(d = 0): Jeton | undefined {
    return this.js[this.i + d];
  }
  prendre(): Jeton | undefined {
    return this.js[this.i++];
  }
  /** Les blancs, sans les paragraphes (`par` : aussi). */
  sauterBlancs(par = false) {
    while (this.voir()?.k === 'sp' || (par && this.voir()?.k === 'par')) this.i++;
  }
  /** Le jeton suivant, s'il est celui-ci ; blancs sautés. */
  accepterCs(v: string): boolean {
    const avant = this.i;
    this.sauterBlancs();
    if (estCs(this.voir(), v)) {
      this.i++;
      return true;
    }
    this.i = avant;
    return false;
  }
  accepterCh(v: string, blancs = true): boolean {
    const avant = this.i;
    if (blancs) this.sauterBlancs();
    if (estCh(this.voir(), v)) {
      this.i++;
      return true;
    }
    this.i = avant;
    return false;
  }

  /** **Un groupe** `{…}`, sans ses accolades ; nul s'il n'y en a pas. */
  groupe(): Jeton[] | null {
    const avant = this.i;
    this.sauterBlancs();
    if (!estCh(this.voir(), '{')) {
      this.i = avant;
      return null;
    }
    this.i++;
    return this.jusquA((j, prof) => prof === 0 && estCh(j, '}'));
  }

  /** **Un argument** : un groupe, ou un seul jeton (`\frac12`). */
  argument(): Jeton[] {
    const g = this.groupe();
    if (g) return g;
    this.sauterBlancs();
    const j = this.prendre();
    return j ? [j] : [];
  }

  /** **Un argument délimité** `[…]`, `(…)`, `<…>` : nul s'il n'ouvre pas ici. Les accolades protègent. */
  optionnel(ouvre = '[', ferme = ']'): Jeton[] | null {
    const avant = this.i;
    this.sauterBlancs();
    if (!estCh(this.voir(), ouvre)) {
      this.i = avant;
      return null;
    }
    this.i++;
    let imbrique = 0;
    return this.jusquA((j, prof) => {
      if (prof !== 0) return false;
      if (ouvre !== ferme && estCh(j, ouvre)) imbrique++;
      if (estCh(j, ferme)) {
        if (imbrique === 0) return true;
        imbrique--;
      }
      return false;
    });
  }

  /**
   * Les jetons jusqu'à celui qui arrête (exclu, consommé) ; `prof` : la
   * profondeur d'accolades. Le flux épuisé rend ce qu'il a lu.
   */
  jusquA(arrete: (j: Jeton, prof: number) => boolean): Jeton[] {
    const out: Jeton[] = [];
    let prof = 0;
    while (!this.fini) {
      const j = this.prendre()!;
      if (arrete(j, prof)) return out;
      if (estCh(j, '{')) prof++;
      else if (estCh(j, '}')) prof--;
      out.push(j);
    }
    return out;
  }
}

/** **Couper au premier niveau** sur un caractère (`a,b` → `a`, `b`). Pur. */
export function couper(js: readonly Jeton[], sep: string): Jeton[][] {
  const parts: Jeton[][] = [[]];
  let prof = 0;
  for (const j of js) {
    if (estCh(j, '{') || estCh(j, '(') || estCh(j, '[')) prof++;
    else if (estCh(j, '}') || estCh(j, ')') || estCh(j, ']')) prof--;
    if (prof === 0 && estCh(j, sep)) parts.push([]);
    else parts[parts.length - 1].push(j);
  }
  return parts;
}

/** Sans blancs en tête ni en queue. Pur. */
export function rogner(js: readonly Jeton[]): Jeton[] {
  let a = 0;
  let b = js.length;
  while (a < b && estBlanc(js[a])) a++;
  while (b > a && estBlanc(js[b - 1])) b--;
  return js.slice(a, b);
}

/** Les conditions de mise en page de cpgekit : un écran n'est ni compact, ni imprimé, ni un téléphone. */
const CONDITIONS = new Set(['ifcompact', 'ifprint', 'ifphone', 'iftablet', 'ifweb', 'ifdraft', 'ifscore']);

/** **Les conditions tranchées** : `\ifcompact A\else B\fi` → `B`. Pur. */
export function sansConditions(js: readonly Jeton[]): Jeton[] {
  const out: Jeton[] = [];
  // Pour chaque condition ouverte : garde-t-on ce qu'on lit ?
  const pile: boolean[] = [];
  const garde = () => pile.every(Boolean);
  for (const j of js) {
    if (j.k === 'cs' && CONDITIONS.has(j.v)) {
      pile.push(false);
      continue;
    }
    if (pile.length && j.k === 'cs' && j.v === 'else') {
      pile[pile.length - 1] = !pile[pile.length - 1];
      continue;
    }
    if (pile.length && j.k === 'cs' && j.v === 'fi') {
      pile.pop();
      continue;
    }
    if (garde()) out.push(j);
  }
  return out;
}
