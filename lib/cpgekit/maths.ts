import { Flux, couper, enTexte, estBlanc, estCh, estCs, jetons, rogner, type Jeton } from '@/lib/cpgekit/lexique';

/**
 * **Les mathématiques de cpgekit, en LaTeX de base** (chantier 0.64, lot 5)
 * — chaque commande de `cpgemath` qu'un sujet emploie, traduite d'après sa
 * définition dans le kit, pour KaTeX : les délimiteurs (`\XDeclareDelimiters`
 * : `\delim`, `\nm`, `\sprod`, `\icc`, `\xPr`…), les opérateurs
 * (`\XDeclareMathOperator`, `\XDeclareBigOperator`), les symboles, les
 * raccourcis hérités. Une commande inconnue passe telle quelle : KaTeX la
 * signale, et le relevé du convertisseur la nomme.
 *
 * Pur.
 */

/** Les réglages d'un sujet (`\cpgesetupmath`), et ce que le document numérote. */
export interface Reglages {
  /** `inner product={separator=…}` : `;` par défaut. */
  sprodSep: string;
  /** `interval={separator=…}` : `;` par défaut. */
  intSep: string;
  /** `transpose={l|r}` : à gauche `{}^{\mathsf t}A`, à droite `A^{\top}`. */
  transpose: 'gauche' | 'droite';
}

export interface Etat {
  reglages: Reglages;
  /** Le compteur des équations numérotées (`\<\n…\>`). */
  equation: number;
  /** `\lb{x}` → `(3)` ; `\xques<x>` → `3`. */
  etiquettes: Map<string, string>;
}

export interface Contexte {
  etat: Etat;
  /** Une formule centrée : `\xforall` y est un symbole, `\xfrac` une fraction. */
  display: boolean;
  /** Entre `\left` et `\right` : `\tq` y est `\middle|`. */
  taille: Taille;
}

/** La taille d'un délimiteur : `auto` (`\left…\right`), 0 (rien), 1 à 4 (`\big`…`\Bigg`). */
type Taille = 'auto' | 0 | 1 | 2 | 3 | 4;

export const REGLAGES_PAR_DEFAUT: Reglages = { sprodSep: ';', intSep: ';', transpose: 'gauche' };
export const nouvelEtat = (reglages: Partial<Reglages> = {}): Etat => ({ reglages: { ...REGLAGES_PAR_DEFAUT, ...reglages }, equation: 0, etiquettes: new Map() });

/** **Une formule**, traduite. Pur, à l'état près (les équations numérotées). */
export function traduireMaths(js: readonly Jeton[], ctx: Contexte): string {
  const f = new Flux(js);
  let out = '';
  while (!f.fini) out += un(f, ctx);
  return out;
}

const tr = (js: readonly Jeton[], ctx: Contexte) => traduireMaths(js, ctx);

/** Un pas : un jeton, ou une commande et ses arguments. */
function un(f: Flux, ctx: Contexte): string {
  const j = f.prendre()!;
  if (j.k === 'sp' || j.k === 'par') return ' ';
  if (j.k === 'ch') {
    if (j.v === '{') {
      f.i--;
      return `{${tr(f.groupe() ?? [], ctx)}}`;
    }
    return j.v;
  }
  if (j.v === ' ') return '\\space ';
  const h = COMMANDES[j.v];
  if (h) return h(f, ctx);
  // Une commande que KaTeX connaît, ou qu'il signalera.
  const suivant = f.voir();
  return `\\${j.v}${/[A-Za-z]/.test(j.v) && suivant?.k === 'ch' && /[A-Za-z0-9]/.test(suivant.v) ? ' ' : ''}`;
}

// ------------------------------------------------------------------ délimiteurs

const PAIRES: Record<string, [string, string, Jeton]> = {
  la: ['\\langle', '\\rangle', { k: 'cs', v: 'ra' }],
  lV: ['\\lVert', '\\rVert', { k: 'cs', v: 'rV' }],
  lf: ['\\lfloor', '\\rfloor', { k: 'cs', v: 'rf' }],
  lc: ['\\lceil', '\\rceil', { k: 'cs', v: 'rc' }],
};
const GRANDS = ['', 'big', 'Big', 'bigg', 'Bigg'];

/** Une espace après un mot de contrôle : `\langle` ne se colle pas à ce qui suit. */
const clos = (t: string) => (/\\[A-Za-z]+$/.test(t) ? `${t} ` : t);

/** `\left(` ou `\bigl(` ou `(` ; `.` : rien. */
function gauche(d: string, t: Taille): string {
  if (t === 'auto') return clos(`\\left${d}`);
  if (t === 0) return d === '.' ? '' : clos(d);
  return d === '.' ? '' : clos(`\\${GRANDS[t]}l${d}`);
}
function droite(d: string, t: Taille): string {
  if (t === 'auto') return clos(`\\right${d}`);
  if (t === 0) return d === '.' ? '' : clos(d);
  return d === '.' ? '' : clos(`\\${GRANDS[t]}r${d}`);
}

/** Les modificateurs d'un délimiteur : `*`, `\l`, `\r`, `\es{}`, `\sa{}`, `\sz{}`, `\br{}`. */
function modificateurs(f: Flux): { taille: Taille | null; cote: 'l' | 'r' | null } {
  let taille: Taille | null = null;
  let cote: 'l' | 'r' | null = null;
  for (;;) {
    f.sauterBlancs();
    const j = f.voir();
    if (estCh(j, '*')) f.i++;
    else if (estCs(j, 'l') || estCs(j, 'r')) {
      cote = j.v as 'l' | 'r';
      f.i++;
    } else if (estCs(j, 'es') || estCs(j, 'br')) {
      f.i++;
      if (estCh(f.voir(), '{')) f.groupe();
    } else if (estCs(j, 'sz') || estCs(j, 'sa')) {
      f.i++;
      const n = Number(enTexte(f.argument()).trim());
      taille = Number.isInteger(n) ? (n >= 5 ? 'auto' : (Math.max(0, n) as Taille)) : null;
    } else return { taille, cote };
  }
}

/** Les indices et exposants qui suivent un délimiteur (`E{_^}`), et `\ss`. */
function apres(f: Flux, ctx: Contexte): string {
  let out = '';
  f.accepterCs('ss');
  for (;;) {
    const j = f.voir();
    if (!estCh(j, '_') && !estCh(j, '^')) return out;
    f.i++;
    out += `${j.v}{${tr(f.argument(), { ...ctx, taille: 0 })}}`;
  }
}

/**
 * **Un délimiteur choisi par l'auteur** (`\delim`, et tout ce que
 * `\XDeclareDelimiters` déclare sans étoile) : `(…)`, `[…]`, `\{…\}`,
 * `|…|`, `\|…\|`, `\la…\ra`, `\lV…\rV`, `\lf…\rf`, `\lc…\rc`, ou `{…}`
 * (sans délimiteur). Nul s'il n'y en a pas. `milieu` : ce que la commande
 * fait du contenu.
 */
export function delimite(f: Flux, ctx: Contexte, milieu: (contenu: string) => string = (c) => c): string | null {
  const { taille: lue, cote } = modificateurs(f);
  const taille: Taille = lue ?? 'auto';
  f.sauterBlancs();
  const j = f.voir();
  const nomCs = j?.k === 'cs' ? j.v : null;
  let l: string;
  let r: string;
  let contenu: Jeton[] | null;
  if (estCh(j, '(')) [l, r, contenu] = ['(', ')', f.optionnel('(', ')')];
  else if (estCh(j, '[')) [l, r, contenu] = ['[', ']', f.optionnel('[', ']')];
  else if (estCh(j, '|')) {
    f.i++;
    [l, r, contenu] = ['|', '|', f.jusquA((x, p) => p === 0 && estCh(x, '|'))];
  } else if (estCs(j, '{')) {
    f.i++;
    let n = 0;
    [l, r, contenu] = ['\\{', '\\}', f.jusquA((x) => (estCs(x, '{') ? (n++, false) : estCs(x, '}') ? n-- === 0 : false))];
  } else if (estCs(j, '|')) {
    f.i++;
    [l, r, contenu] = ['\\|', '\\|', f.jusquA((x) => estCs(x, '|'))];
  } else if (nomCs && PAIRES[nomCs]) {
    f.i++;
    const [a, b, fin] = PAIRES[nomCs];
    [l, r, contenu] = [a, b, f.jusquA((x) => estCs(x, (fin as { v: string }).v))];
  } else if (estCh(j, '{')) {
    const g = f.groupe() ?? [];
    return milieu(tr(g, { ...ctx, taille: 0 })) + apres(f, ctx);
  } else return null;
  const dedans = tr(contenu ?? [], { ...ctx, taille });
  const [lg, rd] = cote === 'l' ? [gauche(l, taille), droite('.', taille)] : cote === 'r' ? [gauche('.', taille), droite(r, taille)] : [gauche(l, taille), droite(r, taille)];
  return `${lg}${milieu(dedans)}${rd}${apres(f, ctx)}`;
}

/**
 * **`\fulldelim{…}`** : chaque `(…)`, `[…]`, `\{…\}` de l'argument devient
 * `\left…\right` — le kit y remplace chaque ouvrant par `\delim`. Un crochet
 * sans son pendant (`]0,1[`) reste tel quel.
 */
function auto(js: readonly Jeton[], ctx: Contexte): string {
  const fermant = (o: Jeton): ((j: Jeton) => boolean) | null =>
    estCh(o, '(') ? (j) => estCh(j, ')') : estCh(o, '[') ? (j) => estCh(j, ']') : estCs(o, '{') ? (j) => estCs(j, '}') : null;
  let out = '';
  let n = 0;
  while (n < js.length) {
    const o = js[n];
    const ferme = fermant(o);
    if (ferme) {
      // Le pendant, au même niveau d'accolades et d'ouvrants du même genre.
      let prof = 0;
      let meme = 0;
      let k = n + 1;
      for (; k < js.length; k++) {
        const j = js[k];
        if (estCh(j, '{')) prof++;
        else if (estCh(j, '}')) prof--;
        else if (prof === 0 && fermant(j) && enTexte([j]) === enTexte([o])) meme++;
        else if (prof === 0 && ferme(j)) {
          if (meme === 0) break;
          meme--;
        }
      }
      if (k < js.length) {
        const [l, r] = estCs(o, '{') ? ['\\{', '\\}'] : [enTexte([o]), enTexte([js[k]])];
        out += `${gauche(l, 'auto')}${auto(js.slice(n + 1, k), { ...ctx, taille: 'auto' })}${droite(r, 'auto')}`;
        n = k + 1;
        continue;
      }
    }
    // Le reste, par la traduction ordinaire : un jeton, ou une commande et ses arguments.
    let fin = n + 1;
    if (estCs(o)) {
      // Une commande et ses groupes : jusqu'au prochain ouvrant hors groupe.
      let prof = 0;
      for (; fin < js.length; fin++) {
        const j = js[fin];
        if (estCh(j, '{')) prof++;
        else if (estCh(j, '}')) prof--;
        else if (prof === 0 && (fermant(j) || estCs(j))) break;
      }
    } else if (estCh(o, '{')) {
      let prof = 1;
      for (; fin < js.length && prof > 0; fin++) {
        if (estCh(js[fin], '{')) prof++;
        else if (estCh(js[fin], '}')) prof--;
      }
    }
    out += tr(js.slice(n, fin), ctx);
    n = fin;
  }
  return out;
}

/** Un délimiteur fixe, l'argument entre accolades (`\XDeclareDelimiters*`) : `\icc{a,b}`, `\sprod{x,y}`. */
function fixe(l: string, r: string, milieu: (js: Jeton[], ctx: Contexte) => string) {
  return (f: Flux, ctx: Contexte) => {
    const { taille: lue } = modificateurs(f);
    const taille: Taille = lue ?? 'auto';
    const g = f.groupe() ?? f.argument();
    return `${gauche(l, taille)}${milieu(g, { ...ctx, taille })}${droite(r, taille)}${apres(f, ctx)}`;
  };
}

/** `a,b` → `a\,;\,b` ; un côté vide : `\cdot`. */
const deuxArgs = (sep: (ctx: Contexte) => string) => (js: Jeton[], ctx: Contexte) => {
  const [a, ...reste] = couper(js, ',');
  const b = reste.length ? reste.flatMap((x, n) => (n ? [{ k: 'ch', v: ',' } as Jeton, ...x] : x)) : null;
  const ga = rogner(a).length ? tr(a, ctx) : '\\cdot ';
  if (b === null) return `\\cdot\\,${clos(sep(ctx))}\\,\\cdot `;
  return `${ga}\\,${clos(sep(ctx))}\\,${rogner(b).length ? tr(b, ctx) : '\\cdot '}`;
};
const separateur = (s: string) => (ctx: Contexte) => (s === '|' ? (ctx.taille === 'auto' ? '\\middle|' : '\\mid') : s);

// ------------------------------------------------------------------ commandes

type Commande = (f: Flux, ctx: Contexte) => string;

const symbole = (s: string): Commande => (f) => {
  const suivant = f.voir();
  return s + (/[A-Za-z]$/.test(s) && suivant?.k === 'ch' && /[A-Za-z0-9]/.test(suivant.v) ? ' ' : '');
};

/** Une commande à un argument : `\nm{x}` → `\left\Vert x\right\Vert`. */
const unArg = (forme: (a: string) => string): Commande => (f, ctx) => forme(tr(f.argument(), ctx));

/** Un opérateur qui prend ensuite un délimiteur de l'auteur (`\xcos(…)`, `\xPr_{X}(…)`). */
function operateur(nom: string, opts: { limites?: boolean; indice?: boolean } = {}): Commande {
  return (f, ctx) => {
    const etoile = f.accepterCh('*');
    f.accepterCs('ss');
    let out = nom;
    if (etoile || opts.limites) out += etoile ? '\\limits' : '';
    for (;;) {
      const j = f.voir();
      if (!estCh(j, '_') && !estCh(j, '^')) break;
      f.i++;
      out += `${j.v}{${tr(f.argument(), { ...ctx, taille: 0 })}}`;
    }
    const d = delimite(f, ctx);
    return d === null ? `${out} ` : `${out}${d}`;
  };
}

/** `\xfrac{a}{b}` : une fraction dans une formule centrée ; `a/b` dans la ligne, entre parenthèses si composé. */
function fraction(num: Jeton[], den: Jeton[], ctx: Contexte, etoile: boolean): string {
  if (etoile || ctx.display) return `\\frac{${tr(num, ctx)}}{${tr(den, ctx)}}`;
  const un = (js: Jeton[]) => {
    const r = rogner(js);
    // Un seul jeton, ou un groupe doublé (`{{a+b}}`) : sans parenthèses.
    const seul = r.length === 1 || (estCh(r[0], '{') && estCh(r[r.length - 1], '}') && new Flux(r).groupe()?.length === r.length - 2);
    return seul ? tr(r, ctx) : `(${tr(r, ctx)})`;
  };
  return `{${un(num)}}/{${un(den)}}`;
}

/** `\xder{f}{x^2}` : `\frac{\mathrm d^{2}f}{\mathrm dx^{2}}` ; `\xderp` : les `\partial`. */
function derivee(partielle: boolean): Commande {
  return (f, ctx) => {
    const etoile = f.accepterCh('*');
    let ordre: string | null = null;
    let point: string | null = null;
    if (f.accepterCs('or')) ordre = tr(f.argument(), ctx);
    else if (f.accepterCs('vl')) point = tr(f.argument(), ctx);
    const fonction = tr(f.argument(), ctx);
    const variables = couper(f.argument(), ',').map((v) => {
      const [base, ...exp] = couper(v, '^');
      return { base: tr(base, ctx).trim(), ordre: exp.length ? tr(exp.flat(), ctx).trim() : null };
    });
    const d = partielle ? '\\partial ' : '\\mathrm{d}';
    const total = ordre ?? (variables.length === 1 && !partielle ? (variables[0].ordre ?? '1') : String(variables.reduce((s, v) => s + (Number(v.ordre ?? 1) || 1), 0)));
    const haut = `${d}${total !== '1' ? `^{${total}}` : ''}${fonction}`;
    const bas = variables.map((v) => `${d}${v.base}${v.ordre ? `^{${v.ordre}}` : ''}`).join('');
    const frac = etoile || ctx.display ? `\\frac{${haut}}{${bas}}` : `${haut}/${bas}`;
    const suite = delimite(f, ctx);
    return `${frac}${suite ?? ''}${point ? `\\Big|_{${point}}` : ''}`;
  };
}

/** `\xforall x\in A\;` : un symbole dans une formule centrée, des mots dans la ligne. */
function quantificateur(exists: boolean): Commande {
  return (f, ctx) => {
    const etoile = f.accepterCh('*');
    const unique = exists && f.accepterCh('!');
    const majuscule = f.accepterCs('M');
    const feminin = exists && f.accepterCs('f');
    const pluriel = f.accepterCs('p');
    const corps = tr(
      f.jusquA((j) => estCs(j, ';')),
      ctx
    ).trim();
    if (ctx.display) return exists ? `\\exists${unique ? '!' : ''}\\,${corps}\\enskip;\\enskip ` : `\\forall ${corps}\\quad `;
    if (etoile) return exists ? `\\exists${unique ? '!' : ''}\\,${corps}\\ ;\\ ` : `\\forall ${corps},\\ `;
    if (!exists) return `\\text{${majuscule ? 'Pour' : 'pour'} tou${pluriel ? 's' : 't'} }${corps}\\text{, }`;
    return `\\text{${majuscule ? 'I' : 'i'}l existe }${corps}${unique ? `\\text{ unique${pluriel ? 's' : ''}}` : ''}\\text{ tel${feminin ? 'le' : ''}${pluriel ? 's' : ''} que }`;
  };
}

/** `\xmatrix(…)` : `pmatrix` ; `[…]` : `bmatrix` ; `|…|` : `vmatrix` ; `\s` : en petit. */
const matrice: Commande = (f, ctx) => {
  const petite = f.accepterCs('s');
  if (f.accepterCs('al')) f.argument();
  const { taille } = modificateurs(f);
  f.sauterBlancs();
  const j = f.voir();
  const env: Record<string, string> = { '(': 'pmatrix', '[': 'bmatrix', '|': 'vmatrix' };
  let contenu: Jeton[] | null = null;
  let genre = 'matrix';
  let l = '';
  let r = '';
  if (estCh(j, '(') || estCh(j, '[')) {
    genre = env[j.v];
    contenu = j.v === '(' ? f.optionnel('(', ')') : f.optionnel('[', ']');
    [l, r] = j.v === '(' ? ['(', ')'] : ['[', ']'];
  } else if (estCh(j, '|')) {
    f.i++;
    genre = 'vmatrix';
    contenu = f.jusquA((x, p) => p === 0 && estCh(x, '|'));
    [l, r] = ['|', '|'];
  } else if (estCs(j, '|')) {
    f.i++;
    genre = 'Vmatrix';
    contenu = f.jusquA((x) => estCs(x, '|'));
    [l, r] = ['\\|', '\\|'];
  } else contenu = f.groupe();
  const dedans = tr(contenu ?? [], { ...ctx, taille: 0 });
  void taille;
  if (petite) return `${l ? `\\left${l}` : ''}\\begin{smallmatrix}${dedans}\\end{smallmatrix}${r ? `\\right${r}` : ''}${apres(f, ctx)}`;
  return `\\begin{${genre}}${dedans}\\end{${genre}}${apres(f, ctx)}`;
};

/** `\func g{A}{B}{x}{e}` : la flèche sur deux lignes ; `\func*{g}{x}{e}` : sur une. */
const fonction: Commande = (f, ctx) => {
  if (f.accepterCh('*')) {
    const nom = tr(f.argument(), ctx).trim();
    const x = tr(f.argument(), ctx);
    const e = tr(f.argument(), ctx);
    return `${nom ? `${nom}\\colon ` : ''}${x}\\longmapsto ${e}`;
  }
  const align = f.optionnel() ? 'rcl' : 'rcl';
  const [nom, a, b, x, e] = [0, 1, 2, 3, 4].map(() => tr(f.argument(), ctx));
  return `${nom.trim() ? `${nom}\\colon ` : ''}\\begin{array}{${align}}${a}&\\longrightarrow&${b}\\\\ ${x}&\\longmapsto&${e}\\end{array}`;
};

/** `\interv]0,\pi[` : les crochets que l'on écrit, le séparateur des intervalles. */
const intervalle: Commande = (f, ctx) => {
  const { taille: lue } = modificateurs(f);
  const taille: Taille = lue ?? 'auto';
  f.sauterBlancs();
  const o = f.prendre();
  if (!estCh(o, '[') && !estCh(o, ']')) return '\\interv';
  const contenu = f.jusquA((x, p) => p === 0 && (estCh(x, '[') || estCh(x, ']')));
  const fermant = f.js[f.i - 1] as { v: string };
  return `${gauche(o.v, taille)}${deuxArgs(() => ctx.etat.reglages.intSep)(contenu, { ...ctx, taille })}${droite(fermant.v, taille)}`;
};

const OPERATEURS_X: Record<string, string> = {
  arccos: '\\arccos', arcsin: '\\arcsin', arctan: '\\arctan', arg: '\\arg', cos: '\\cos', cosh: '\\cosh', det: '\\det', dim: '\\dim', deg: '\\deg', exp: '\\exp',
  ln: '\\ln', log: '\\log', sin: '\\sin', sinh: '\\sinh', tan: '\\tan', tanh: '\\tanh', max: '\\max', min: '\\min', lim: '\\lim', liminf: '\\liminf', limsup: '\\limsup',
  inf: '\\inf', sup: '\\sup', card: '\\operatorname{card}', codim: '\\operatorname{codim}', cotan: '\\operatorname{cotan}', cotanh: '\\operatorname{cotanh}',
  id: '\\operatorname{id}', Im: '\\operatorname{Im}', rg: '\\operatorname{rg}', rang: '\\operatorname{rang}', sign: '\\operatorname{sign}', tr: '\\operatorname{tr}',
  val: '\\operatorname{val}', ker: '\\operatorname{Ker}', im: '\\operatorname{Im}', com: '\\operatorname{Com}', re: '\\operatorname{Re}', vect: '\\operatorname{Vect}',
  pgcd: '\\operatorname*{pgcd}', ppcm: '\\operatorname*{ppcm}',
};

/** `\mathcal{…}` : son argument entre accolades ; `\mathcal\mathcal G` (LaTeX le tolère) devient `\mathcal{\mathcal{G}}`. */
const POLICES = ['mathcal', 'mathbf', 'mathbb', 'mathrm', 'mathscr', 'mathfrak', 'mathsf', 'mathit', 'mathtt', 'boldsymbol', 'bm'];
const police = (nom: string): Commande => (f, ctx) => {
  const a = f.argument();
  if (a.length === 1 && estCs(a[0]) && POLICES.includes(a[0].v)) return `\\${nom}{${police(a[0].v)(f, ctx)}}`;
  return `\\${nom}{${tr(a, ctx)}}`;
};

const COMMANDES: Record<string, Commande> = {
  // La taille du texte ne passe pas dans une formule.
  ...Object.fromEntries(['small', 'normalsize', 'footnotesize', 'scriptsize', 'large', 'Large', 'itshape', 'upshape', 'bfseries', 'normalfont', 'relax', 'nonumber', 'notag'].map((n) => [n, () => ''])),
  ...Object.fromEntries(POLICES.map((n) => [n, police(n === 'bm' ? 'boldsymbol' : n)])),
  // Les symboles (`\cpgesetupmath{symbol=…}`).
  R: symbole('\\mathbb{R}'), C: symbole('\\mathbb{C}'), N: symbole('\\mathbb{N}'), Z: symbole('\\mathbb{Z}'), Q: symbole('\\mathbb{Q}'), U: symbole('\\mathbb{U}'), K: symbole('\\mathbb{K}'),
  veps: symbole('\\varepsilon'), vphi: symbole('\\varphi'), Chi: symbole('\\chi'), bfone: symbole('\\mathbf{1}'), e: symbole('\\mathrm{e}'),
  d: symbole('\\mathrm{d}'), dt: symbole('\\mathrm{d}'), diff: symbole('\\,\\mathrm{d}'), Diff: symbole('\\mathrm{D}'), grad: symbole('\\boldsymbol{\\nabla}'), vnabla: symbole('\\boldsymbol{\\nabla}'),
  EE: symbole('\\mathbf{E}'), PP: symbole('\\mathbf{P}'), VV: symbole('\\mathbf{V}'), Va: symbole('\\operatorname{\\mathbf{V}}'),
  opn: symbole('\\operatorname'),
  cotan: symbole('\\operatorname{cotan}'), card: symbole('\\operatorname{card}'), tr: symbole('\\operatorname{tr}'), re: symbole('\\operatorname{Re}'), im: symbole('\\operatorname{Im}'),
  com: symbole('\\operatorname{Com}'), Com: symbole('\\operatorname{Com}'), id: symbole('\\operatorname{id}'), diag: symbole('\\operatorname{diag}'), sign: symbole('\\operatorname{sign}'),
  // Les raccourcis hérités (`\set@legacyshorthcuts`).
  ds: symbole('\\displaystyle'), ts: symbole('\\textstyle'), leq: symbole('\\leqslant'), geq: symbole('\\geqslant'), le: symbole('\\leqslant'), ge: symbole('\\geqslant'),
  setminus: symbole('\\smallsetminus'), ssi: symbole('\\Longleftrightarrow'), lra: symbole('\\longrightarrow'), Lra: symbole('\\Longrightarrow'), Llra: symbole('\\Longleftrightarrow'),
  llim: symbole('\\lim\\limits'), lsum: symbole('\\sum\\limits'), lprod: symbole('\\prod\\limits'), lcap: symbole('\\bigcap\\limits'), lcup: symbole('\\bigcup\\limits'),
  divise: symbole('\\mid'), nodivise: symbole('\\nmid'), cramped: (f, ctx) => tr(f.argument(), ctx), eline: () => '',
  bca: symbole('\\begin{dcases}'), eca: symbole('\\end{dcases}'),
  qtext: (f) => `\\quad\\text{${enTexte(f.argument())}}\\quad `,
  // Les normes, les crochets, les produits.
  nm: unArg((a) => `\\left\\Vert ${a}\\right\\Vert `),
  nmm: unArg((a) => `|\\!|\\!|${a}|\\!|\\!|`),
  pds: unArg((a) => `\\langle ${a}\\rangle `),
  sgpe: unArg((a) => `\\langle ${a}\\rangle `),
  lrfloor: unArg((a) => `\\lfloor ${a}\\rfloor `),
  OV: (f, ctx) => {
    const k = f.optionnel();
    const a = tr(f.argument(), ctx);
    return k ? `\\overline{${a}}^{[${tr(k, ctx)}]}` : `\\overline{${a}}`;
  },
  trans: (f, ctx) => {
    const etoile = f.accepterCh('*');
    f.optionnel();
    const a = tr(f.argument(), ctx);
    const droite_ = etoile ? ctx.etat.reglages.transpose !== 'droite' : ctx.etat.reglages.transpose === 'droite';
    return droite_ ? `{${a}}^{\\top}` : `{}^{\\mathsf{t}}{${a}}`;
  },
  MN: (f, ctx) => {
    const n = f.accepterCh('_', false) ? tr(f.argument(), ctx) : 'n';
    const k = f.optionnel('(', ')');
    return `\\mathcal{M}_{${n}}(${k ? tr(k, ctx) : '\\mathbb{K}'})`;
  },
  GL: (f, ctx) => {
    const etoile = f.accepterCh('*', false);
    const n = f.accepterCh('_', false) ? tr(f.argument(), ctx) : 'n';
    const k = f.optionnel('(', ')');
    return `\\operatorname{GL}${etoile ? '' : `_{${n}}`}(${k ? tr(k, ctx) : '\\mathbb{K}'})`;
  },
  // Les délimiteurs de l'auteur.
  delim: (f, ctx) => delimite(f, ctx) ?? '',
  fulldelim: (f, ctx) => {
    f.optionnel();
    return auto(f.argument(), ctx);
  },
  recdelim: (f, ctx) => {
    f.optionnel();
    return delimite(f, ctx) ?? '';
  },
  prt: (f, ctx) => fixe('(', ')', (js, c) => tr(js, c))(f, ctx),
  brk: (f, ctx) => fixe('[', ']', (js, c) => tr(js, c))(f, ctx),
  brc: (f, ctx) => fixe('\\{', '\\}', (js, c) => tr(js, c))(f, ctx),
  ens: (f, ctx) => fixe('\\{', '\\}', (js, c) => tr(js, c))(f, ctx),
  abs: (f, ctx) => fixe('|', '|', (js, c) => tr(js, c))(f, ctx),
  norm: (f, ctx) => fixe('\\|', '\\|', (js, c) => tr(js, c))(f, ctx),
  ang: (f, ctx) => fixe('\\langle', '\\rangle', (js, c) => tr(js, c))(f, ctx),
  floor: (f, ctx) => fixe('\\lfloor', '\\rfloor', (js, c) => tr(js, c))(f, ctx),
  ceil: (f, ctx) => fixe('\\lceil', '\\rceil', (js, c) => tr(js, c))(f, ctx),
  xnorm: (f, ctx) => fixe('\\lVert', '\\rVert', (js, c) => (rogner(js).length ? tr(js, c) : '\\,\\cdot\\,'))(f, ctx),
  icc: (f, ctx) => fixe('[', ']', deuxArgs(() => ctx.etat.reglages.intSep))(f, ctx),
  ico: (f, ctx) => fixe('[', '[', deuxArgs(() => ctx.etat.reglages.intSep))(f, ctx),
  ioc: (f, ctx) => fixe(']', ']', deuxArgs(() => ctx.etat.reglages.intSep))(f, ctx),
  ioo: (f, ctx) => fixe(']', '[', deuxArgs(() => ctx.etat.reglages.intSep))(f, ctx),
  // KaTeX ne dimensionne pas `\llbracket` : il garde sa taille.
  iic: (f, ctx) => {
    modificateurs(f);
    const g = f.groupe() ?? f.argument();
    return `\\llbracket ${deuxArgs(() => ctx.etat.reglages.intSep)(g, { ...ctx, taille: 0 })}\\rrbracket ${apres(f, ctx)}`;
  },
  sprod: (f, ctx) => fixe('\\langle', '\\rangle', deuxArgs(separateur(ctx.etat.reglages.sprodSep)))(f, ctx),
  interv: intervalle,
  ii: intervalle,
  tq: (_f, ctx) => (ctx.taille === 'auto' ? '\\;\\middle|\\;' : ctx.taille === 0 ? '\\mid ' : `\\${GRANDS[ctx.taille]}m|`),
  given: (_f, ctx) => (ctx.taille === 'auto' ? '\\;\\middle|\\;' : '\\mid '),
  // Les opérateurs qui prennent un délimiteur.
  xPr: operateur('\\mathbf{P}'),
  xEs: operateur('\\mathbf{E}'),
  xVa: operateur('\\mathbf{V}'),
  xCov: operateur('\\mathbf{Cov}'),
  xgo: operateur('\\mathcal{O}'),
  xpo: operateur('\\mathrm{o}'),
  xsum: operateur('\\sum'),
  xprod: operateur('\\prod'),
  xcup: operateur('\\bigcup'),
  xcap: operateur('\\bigcap'),
  xoplus: operateur('\\bigoplus'),
  xint: operateur('\\int'),
  xopn: (f, ctx) => {
    const etoile = f.accepterCh('*');
    const nom = enTexte(f.argument());
    return operateur(`\\operatorname${etoile ? '*' : ''}{${nom}}`)(f, ctx);
  },
  ...Object.fromEntries(Object.entries(OPERATEURS_X).map(([n, s]) => [`x${n}`, operateur(s)])),
  xder: derivee(false),
  xderp: derivee(true),
  xdiff: (f, ctx) => {
    let out = '\\mathrm{d}';
    for (;;) {
      const j = f.voir();
      if (!estCh(j, '_') && !estCh(j, '^')) break;
      f.i++;
      out += `${j.v}{${tr(f.argument(), ctx)}}`;
    }
    out += tr(f.argument(), ctx);
    return out + (delimite(f, ctx) ?? '');
  },
  xfrac: (f, ctx) => {
    const etoile = f.accepterCh('*');
    f.optionnel();
    return fraction(f.argument(), f.argument(), ctx, etoile);
  },
  xforall: quantificateur(false),
  xexists: quantificateur(true),
  xmatrix: matrice,
  func: fonction,
  fct: (f, ctx) => {
    f.optionnel();
    const [a, b, x, e] = [0, 1, 2, 3].map(() => tr(f.argument(), ctx));
    return `\\begin{array}{rcl}${a}&\\longrightarrow&${b}\\\\ ${x}&\\longmapsto&${e}\\end{array}`;
  },
  xbreak: (f, ctx) => {
    f.optionnel();
    return `\\begin{gathered}${tr(f.argument(), ctx)}\\end{gathered}`;
  },
  /** `\ifbool{compact}{…}{…}` : la branche « faux » — le site n'est pas un format compact. */
  ifbool: (f, ctx) => {
    f.argument();
    f.argument();
    return tr(f.argument(), ctx);
  },
  compactbreak: (f, ctx) => {
    f.optionnel();
    return `\\begin{gathered}${tr(f.argument(), ctx)}\\end{gathered}`;
  },
  modulo: (f, ctx) => {
    const [a, b, c] = [0, 1, 2].map(() => tr(f.argument(), ctx));
    return `${a}\\equiv ${b}\\quad[${c}]`;
  },
  ntr: (f, ctx) => `\\mathbf{${tr(f.argument(), ctx)}}_{${tr(f.argument(), ctx)}}`,
  Mn: (f, ctx) => {
    const k = f.optionnel();
    return `\\mathcal{M}_{${tr(f.argument(), ctx)}}(${k ? tr(k, ctx) : '\\mathbb{K}'})`;
  },
  Pmatrix: (f, ctx) => `\\begin{pmatrix}${tr(f.argument(), ctx)}\\end{pmatrix}`,
  // Le TeX des devoirs d'avant cpgekit, ramené à ce que KaTeX connaît.
  aligned: () => '\\begin{aligned}',
  endaligned: () => '\\end{aligned}',
  multicolumn: (f, ctx) => {
    f.argument();
    f.argument();
    return `{${tr(f.argument(), ctx)}}`;
  },
  label: (f) => {
    f.argument();
    return '';
  },
  nonumber: () => '',
  // `{array}[t]{r@{…}l}` : ni position, ni `@{…}`, que KaTeX refuse.
  begin: (f) => {
    const nom = enTexte(f.argument()).trim();
    if (nom !== 'array') return `\\begin{${nom}}`;
    f.optionnel();
    const colonnes = new Flux(f.groupe() ?? []);
    let spec = '';
    while (!colonnes.fini) {
      const j = colonnes.prendre()!;
      if (estCh(j, '@')) colonnes.argument();
      else spec += enTexte([j]);
    }
    return `\\begin{array}{${spec.trim()}}`;
  },
  dd: (f, ctx) => `\\frac{\\partial ${tr(f.argument(), ctx)}}{\\partial ${tr(f.argument(), ctx)}}`,
  // Les renvois, dans une formule.
  xeqref: (f, ctx) => renvoiEquation(f, ctx.etat),
  // Le texte dans une formule : ses formules à lui, ses acronymes.
  text: (f, ctx) => `\\text{${texteDansMaths(f.argument(), ctx)}}`,
  mbox: (f, ctx) => `\\text{${texteDansMaths(f.argument(), ctx)}}`,
  textrm: (f, ctx) => `\\text{${texteDansMaths(f.argument(), ctx)}}`,
  textbf: (f, ctx) => `\\textbf{${texteDansMaths(f.argument(), ctx)}}`,
  textit: (f, ctx) => `\\textit{${texteDansMaths(f.argument(), ctx)}}`,
  emph: (f, ctx) => `\\textit{${texteDansMaths(f.argument(), ctx)}}`,
  up: (f) => `^{\\text{${enTexte(f.argument())}}}`,
};

/** `\xeqref\n{x}` : le numéro de l'équation, entre parenthèses. */
export function renvoiEquation(f: Flux, etat: Etat): string {
  f.accepterCh('*');
  const nu = f.accepterCs('n');
  f.accepterCs('s');
  const pluriel = f.accepterCs('p');
  f.optionnel();
  const cle = enTexte(f.argument()).trim();
  const numero = etat.etiquettes.get(`eq:${cle}`) ?? `(${cle})`;
  // Sans `\n`, un `\autoref` : le mot que dit l'étiquette (`r&x` : relation), puis le numéro.
  return nu ? numero : `${etat.etiquettes.get(`eqmot:${cle}`) ?? 'équation'}${pluriel ? 's' : ''} ${numero}`;
}

/** Les genres d'étiquette de cpgekit : `\lb{r&x}` est une relation. */
export const MOTS_D_ETIQUETTE: Readonly<Record<string, string>> = { f: 'formule', e: 'égalité', i: 'inégalité', m: 'majoration', r: 'relation', p: 'propriété', q: 'équivalence' };

/** Le contenu d'un `\text{…}` : ses `$…$` traduits, le reste tel quel. */
function texteDansMaths(js: readonly Jeton[], ctx: Contexte): string {
  let out = '';
  const f = new Flux(js);
  while (!f.fini) {
    const j = f.prendre()!;
    if (estCh(j, '$')) {
      const m = f.jusquA((x) => estCh(x, '$'));
      out += `$${tr(m, { ...ctx, display: false, taille: 0 })}$`;
    } else if (estCs(j) && ACRONYMES_EN_LIGNE[j.v]) out += ACRONYMES_EN_LIGNE[j.v](f);
    else out += enTexte([j]);
  }
  return out;
}

/** Les acronymes, réglés à part (`lib/cpgekit/acronymes.ts`) ; ici, ceux qui tombent dans un `\text`. */
export const ACRONYMES_EN_LIGNE: Record<string, (f: Flux) => string> = {};

/** **Une formule en clair**, pour les essais. */
export const formule = (src: string, display = false, reglages: Partial<Reglages> = {}) => traduireMaths(jetons(src), { etat: nouvelEtat(reglages), display, taille: 0 });

void estBlanc;
