import { ACRONYMES, RACCOURCIS } from '@/lib/cpgekit/acronymes';
import { Flux, enTexte, estBlanc, estCh, estCs, jetons, rogner, sansConditions, type Jeton } from '@/lib/cpgekit/lexique';
import { ACRONYMES_EN_LIGNE, MOTS_D_ETIQUETTE, nouvelEtat, renvoiEquation, traduireMaths, type Contexte, type Etat, type Reglages } from '@/lib/cpgekit/maths';

/**
 * **Un sujet cpgekit, en Markdown** (chantier 0.64, lot 4) — la structure
 * d'un sujet de `cpgedev` rendue dans ce que la visionneuse sait montrer :
 *
 * - `\parti`/`\wparti` : `##`, `\partii`/`\wpartii` : `###`, numérotés
 *   selon `\cpgesetlabel` ;
 * - `\xques`/`\zques` : un paragraphe qui s'ouvre sur son numéro en gras,
 *   numéroté comme le sujet le compose (`\r` reprend après une partie) ;
 * - `{solution}` : un encadré `solution` replié, titré du numéro ;
 *   `{solution*}` : de même, sans numéro ; les `\xsol` d'un corrigé à part
 *   (`Options.corrige`) : chacun sous sa question, dans l'ordre ;
 * - les devoirs d'avant cpgekit (`{enonce}{cen…}`) : `\partie(…)`,
 *   `\souspartie(…)`, numérotés `1`, `1.A`, et leurs questions `1.3`,
 *   `1.5.1`, comme les compose le kit ;
 * - `\xit`/`\exit`, `{itemize}`, `{enumerate}`, `{discussion}` : des listes ;
 * - `{xtheo}`, `{xlemm}`, `{xdefi}`, `{xnota}`…, `{mini}`, `\nb`, `\ind` : des encadrés ;
 * - `\<…\>`, `{xalign}`, `\[…\]`, `$…$`, `\(…\)` : des formules, par
 *   `traduireMaths`.
 *
 * Une commande inconnue ne s'écrit pas, et se relève.
 *
 * Pur.
 */

export interface Conversion {
  markdown: string;
  /** Le titre long de `\devoir`, s'il y en a un. */
  titre: string | null;
  /** Les commandes que le convertisseur ne connaît pas, et combien de fois. */
  inconnues: Map<string, number>;
  /** Les solutions d'un corrigé à part : posées, et restées sans question. */
  solutions: { posees: number; restantes: number };
  /**
   * Les figures TikZ (`{tikzpicture}`), dans l'ordre : le nom que le texte
   * inclut (`![[nom]]`) et leur source, à compiler à part.
   */
  figures: { nom: string; source: string }[];
}

// ------------------------------------------------------------------ sortie

/** **La sortie** : des lignes, sous des préfixes (`> ` d'un encadré, l'indentation d'un élément de liste). */
class Sortie {
  readonly lignes: string[] = [];
  private para = '';
  private readonly prefixes: { suite: string; marque: string | null }[] = [];

  private prefixe(): string {
    return this.prefixes.map((p) => (p.marque !== null ? '' : p.suite)).join('');
  }
  private ligne(s: string) {
    const p = this.prefixes.map((x) => x.suite).join('');
    const marque = this.prefixes.findIndex((x) => x.marque !== null);
    if (marque >= 0) {
      // La première ligne d'un élément porte sa marque, sous les préfixes qui le contiennent.
      const avant = this.prefixes.slice(0, marque).map((x) => x.suite).join('');
      const m = this.prefixes[marque].marque!;
      this.prefixes[marque].marque = null;
      const apres = this.prefixes.slice(marque + 1).map((x) => x.suite).join('');
      this.lignes.push(`${avant}${m}${apres}${s}`.trimEnd());
      return;
    }
    this.lignes.push(`${p}${s}`.trimEnd());
  }
  private blanc() {
    const p = this.prefixe().trimEnd();
    if (this.lignes.length && this.lignes[this.lignes.length - 1] === p) return;
    if (this.prefixes.some((x) => x.marque !== null)) return;
    this.lignes.push(p);
  }

  ecrire(t: string) {
    this.para += t;
  }
  get enCours() {
    return this.para.trim().length > 0;
  }
  finir() {
    const t = this.para.replace(/[ \t\u00a0]+/g, (m) => (m.includes('\u00a0') ? '\u00a0' : ' ')).trim();
    this.para = '';
    if (!t) return;
    this.ligne(debutSur(t));
    this.blanc();
  }
  maths(latex: string) {
    this.finir();
    this.ligne('$$');
    for (const l of latex.split('\n')) this.ligne(l);
    this.ligne('$$');
    this.blanc();
  }
  /** Un bloc de code, tel quel. */
  code(langage: string, t: string) {
    this.finir();
    this.ligne(`\`\`\`${langage}`);
    for (const l of t.split('\n')) this.ligne(l);
    this.ligne('```');
    this.blanc();
  }
  titre(niveau: number, t: string) {
    this.finir();
    this.ligne(`${'#'.repeat(niveau)} ${t.trim()}`);
    this.blanc();
  }
  ouvrirEncadre(type: string, plie: boolean, titre: string) {
    this.finir();
    this.ligne(`> [!${type}]${plie ? '-' : ''}${titre ? ` ${titre}` : ''}`);
    this.prefixes.push({ suite: '> ', marque: null });
  }
  fermerEncadre() {
    this.finir();
    while (this.lignes.length && this.lignes[this.lignes.length - 1] === this.prefixe().trimEnd()) this.lignes.pop();
    this.prefixes.pop();
    this.blanc();
  }
  /** Un élément de liste : `- `, `1. ` ; ce qui suit s'indente sous lui. */
  ouvrirItem(marque: string) {
    this.finir();
    this.prefixes.push({ suite: ' '.repeat(marque.length), marque });
  }
  fermerItem() {
    this.finir();
    const p = this.prefixes.pop();
    // Un élément resté vide : sa marque seule.
    if (p?.marque) this.lignes.push(`${this.prefixe()}${p.marque}`.trimEnd());
    this.blanc();
  }
  texte(): string {
    this.finir();
    return `${this.lignes.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`;
  }
}

/** Ce qu'un début de paragraphe ne doit pas être : une liste, un titre, une citation. Pur. */
function debutSur(t: string): string {
  return t.replace(/^(\d+)([.)])(\s)/, '$1\\$2$3').replace(/^([#>+-])(\s)/, '\\$1$2');
}

/** Le texte, protégé pour Markdown hors des formules. */
const echapper = (t: string) => t.replace(/([*_\\`])/g, '\\$1').replace(/</g, '&lt;');

// ------------------------------------------------------------------ numérotations

const ROMAINS: [number, string][] = [
  [1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i'],
];
const romain = (n: number) => ROMAINS.reduce((s, [v, r]) => { let out = s; while (n >= v) { out += r; n -= v; } return out; }, '');
const lettre = (n: number) => (n >= 1 && n <= 26 ? String.fromCharCode(96 + n) : String(n));

export interface Raccourcis {
  Q: string;
  q: string;
  P: string;
  p: string;
  X: string;
}

/** **Un numéro**, d'après son motif (`|Q|.|a|`, `partie |A|`, `|I|`) : les raccourcis de cpgekit. Pur. */
export function numero(motif: string, n: number, r: Partial<Raccourcis> = {}): string {
  const propre = motif.replace(/\\[A-Za-z]+\s*/g, '').replace(/[{}]/g, '').replace(/##1/g, '');
  return propre
    .replace(/\|([1aAiIQqPpX])\|/g, (_, c: string) =>
      c === '1' ? String(n) : c === 'a' ? lettre(n) : c === 'A' ? lettre(n).toUpperCase() : c === 'i' ? romain(n) : c === 'I' ? romain(n).toUpperCase() : (r[c as keyof Raccourcis] ?? '')
    )
    .trim();
}

// ------------------------------------------------------------------ le convertisseur

type Liste = { genre: 'num' | 'puce' | 'discussion'; motif: string; n: number; markdown: boolean };

export interface Options {
  reglages?: Partial<Reglages>;
  /** Le corrigé, s'il est à part (`\begin{corrige}`, des `\xsol`) : ses solutions vont sous les questions. */
  corrige?: string;
  /** Le nom de la n-ième figure (à partir de 1) ; à défaut, `figure-<n>.svg`. */
  nomDeFigure?: (n: number) => string;
}

class Convertisseur {
  readonly sortie = new Sortie();
  readonly etat: Etat;
  readonly inconnues = new Map<string, number>();
  titre: string | null = null;
  /** Les motifs de `\cpgesetlabel`. */
  private motifs: Record<string, string> = { enumi: '|1|', enumii: '|Q|.|a|', enumiii: '|q|.|i|', parti: '|A|', partii: '|1|' };
  private parties = { parti: 0, partii: 0 };
  /** Les questions : un compteur par niveau, et ce qui reprend après une partie (`\r`). */
  private questions: { niveaux: number[]; motifs: (string | null)[]; ouvert: boolean; garde: number[] } = { niveaux: [], motifs: [], ouvert: false, garde: [] };
  private derniere = '';
  private listes: Liste[] = [];
  /** Les solutions d'un corrigé à part, et la question qui attend la sienne. */
  solutions: Jeton[][] = [];
  posees = 0;
  private enAttente: string | null = null;
  /** Les blocs de code, sortis du texte avant les jetons. */
  codes: string[] = [];
  /** Les figures TikZ, sorties du texte avant les jetons. */
  figures: string[] = [];
  readonly nomDeFigure: (n: number) => string;

  constructor(options: Options) {
    this.etat = nouvelEtat(options.reglages);
    this.nomDeFigure = options.nomDeFigure ?? ((n) => `figure-${n}.svg`);
  }

  private inconnue(nom: string) {
    this.inconnues.set(nom, (this.inconnues.get(nom) ?? 0) + 1);
  }
  private maths(js: Jeton[], display: boolean): string {
    return traduireMaths(js, { etat: this.etat, display, taille: 0 } satisfies Contexte).trim();
  }

  /** **Un passage** : ses jetons, convertis dans la sortie. */
  passage(js: readonly Jeton[]) {
    const f = new Flux(js);
    while (!f.fini) this.pas(f);
  }

  /** **Un passage en ligne**, rendu à part : un titre, un argument. */
  enLigne(js: readonly Jeton[]): string {
    const sauve = this.sortie;
    const s = new Sortie();
    (this as { sortie: Sortie }).sortie = s;
    this.passage(js);
    (this as { sortie: Sortie }).sortie = sauve;
    return s.texte().replace(/\n+/g, ' ').trim();
  }

  private pas(f: Flux) {
    const j = f.prendre()!;
    const s = this.sortie;
    if (j.k === 'par') return s.finir();
    if (j.k === 'sp') return s.ecrire(' ');
    if (j.k === 'ch') return this.caractere(j.v, f);
    const h = TEXTE[j.v];
    if (h) return h.call(this, f);
    if (j.v in RACCOURCIS) return s.ecrire(acronyme('ac', RACCOURCIS[j.v]));
    if (j.v.length === 1 && !/[A-Za-z]/.test(j.v)) return s.ecrire(echapper(j.v === '\\' ? '' : j.v));
    this.inconnue(j.v);
  }

  private caractere(c: string, f: Flux) {
    const s = this.sortie;
    if (c === '$') {
      if (estCh(f.voir(), '$')) {
        f.i++;
        const m = f.jusquA((x) => estCh(x, '$'));
        f.accepterCh('$', false);
        return s.maths(this.maths(m, true));
      }
      return s.ecrire(`$${this.maths(f.jusquA((x) => estCh(x, '$')), false)}$`);
    }
    if (c === '~') return s.ecrire('\u00a0');
    if (c === '{' || c === '}') return;
    if (c === '-' && estCh(f.voir(), '-')) {
      f.i++;
      if (estCh(f.voir(), '-')) {
        f.i++;
        return s.ecrire('—');
      }
      return s.ecrire('–');
    }
    if (c === '`' && estCh(f.voir(), '`')) return void f.i++;
    if (c === "'" && estCh(f.voir(), "'")) return void f.i++;
    s.ecrire(echapper(c));
  }

  // ---------------------------------------------------------------- formules

  /** `\<…\>` : ses commutateurs, puis la formule — ou un texte, encadré ou non (`\t`, `\r`). */
  formuleCentree(f: Flux) {
    const sw = commutateurs(f);
    const corps = f.jusquA((x) => estCs(x, '>'));
    if (sw.texte) return this.texteCentre(corps, sw.cadre);
    this.sortie.maths(this.assembler(sw, this.maths(corps, true)));
  }

  /** Un texte centré, encadré ou non (`\<\r…\>`, `\resultat{…}`) : en gras s'il est encadré. */
  texteCentre(corps: Jeton[], cadre: boolean) {
    this.sortie.finir();
    // Une formule centrée dans le texte encadré : le passage tel quel, sans gras qui l'enjamberait.
    if (corps.some((x, n) => estCs(x, '[') || estCs(x, '<') || estCs(x, 'begin') || (estCh(x, '$') && estCh(corps[n + 1], '$')))) {
      this.passage(corps);
      return this.sortie.finir();
    }
    const t = this.enLigne(corps);
    this.sortie.ecrire(cadre ? `**${t}**` : t);
    this.sortie.finir();
  }

  /** `\formule[texte]{formule}[étiquette]` : une formule centrée, son texte devant. */
  formule(f: Flux) {
    f.accepterCh('*', false);
    const devant = f.optionnel();
    const m = this.maths(f.argument(), true);
    f.optionnel();
    this.sortie.maths(devant ? `\\text{${this.texteDeFormule(devant)}}\\quad ${m}` : m);
  }

  /** `{xmath}` : une formule numérotée, son `\label` retenu pour `\ref`. */
  xmath(corps: Jeton[]) {
    const i = corps.findIndex((x) => estCs(x, 'label'));
    if (i >= 0) {
      const g = new Flux(corps.slice(i + 1)).groupe();
      if (g) this.etat.etiquettes.set(`eq:${enTexte(g).trim()}`, `(${this.etat.equation + 1})`);
    }
    this.etat.equation++;
    this.sortie.maths(`${this.maths(corps, true)}\\tag{${this.etat.equation}}`);
  }

  private assembler(sw: Commutateurs, m: string, garderLt = true): string {
    let latex = sw.alignement ? `\\begin{aligned}${m}\\end{aligned}` : m;
    if (sw.cadre) latex = `\\boxed{${latex}}`;
    if (sw.gauche && garderLt) latex = `\\text{${this.texteDeFormule(sw.gauche)}}\\quad ${latex}`;
    if (sw.droite) latex = `${latex}\\quad\\text{${this.texteDeFormule(sw.droite)}}`;
    if (sw.numero) {
      this.etat.equation++;
      latex += `\\tag{${this.etat.equation}}`;
    }
    return latex;
  }

  /** Le texte d'un `\lt{…}` : ses formules, à garder dans `\text{…}`. */
  private texteDeFormule(js: Jeton[]): string {
    return this.enLigne(js)
      .replace(/\\([*_`])/g, '$1')
      .replace(/&lt;/g, '<')
      .replace(/\*\*([^*]*)\*\*/g, '\\textbf{$1}')
      .replace(/\*([^*]*)\*/g, '\\textit{$1}')
      .replace(/<sup>([^<]*)<\/sup>/g, '$^{\\text{$1}}$');
  }

  /** `{xalign}` : un texte, puis des `\<…\>` séparés par `\eline` — une formule alignée. */
  xalign(corps: Jeton[]) {
    const f = new Flux(corps);
    const avant: Jeton[] = [];
    const lignes: string[] = [];
    let tete: Jeton[] | null = null;
    while (!f.fini) {
      const j = f.prendre()!;
      if (estCs(j, '<')) {
        const sw = commutateurs(f);
        const m = this.maths(f.jusquA((x) => estCs(x, '>')), true);
        if (sw.gauche && !lignes.length && !rogner(avant).length) tete = sw.gauche;
        lignes.push((sw.gauche && lignes.length ? `\\text{${this.texteDeFormule(sw.gauche)}}\\quad ` : '') + m);
      } else if (estCs(j, 'eline')) continue;
      else if (!lignes.length) avant.push(j);
    }
    const devant = rogner(avant).length ? this.texteDeFormule(rogner(avant)) : tete ? this.texteDeFormule(tete) : '';
    this.sortie.maths(`${devant ? `\\text{${devant}}\\quad ` : ''}\\begin{aligned}${lignes.join('\\\\\n')}\\end{aligned}`);
  }

  // ---------------------------------------------------------------- questions

  /** La solution qu'attend la dernière question, si le corrigé est à part. */
  private poserLaSolution() {
    const label = this.enAttente;
    this.enAttente = null;
    if (label === null || !this.solutions.length) return;
    this.posees++;
    this.solution(this.solutions.shift()!, label, false);
  }

  /** Une solution : un encadré replié, titré du numéro ; ses listes et ses questions à elle. */
  solution(corps: readonly Jeton[], titre: string, etoile: boolean) {
    const s = this.sortie;
    const listes = this.listes;
    this.listes = [];
    const sauve = { ...this.questions, niveaux: [...this.questions.niveaux] };
    const avant = s.lignes.length;
    s.ouvrirEncadre('solution', true, titre);
    const debut = s.lignes.length;
    this.passage(corps);
    this.fermerTout();
    // Une solution* qui ne porte que des réglages ne s'écrit pas.
    if (etoile && !s.enCours && s.lignes.slice(debut).every((l) => /^>?\s*$/.test(l))) {
      s.lignes.splice(avant);
      (s as unknown as { prefixes: unknown[] }).prefixes.pop();
    } else s.fermerEncadre();
    this.listes = listes;
    this.questions = sauve;
  }

  private fermerQuestions() {
    this.poserLaSolution();
    if (!this.questions.ouvert) return;
    this.questions.garde = [...this.questions.niveaux];
    this.questions.ouvert = false;
  }

  question(f: Flux, estQuestion: boolean) {
    this.poserLaSolution();
    const q = this.questions;
    let mod: string | null = null;
    f.sauterBlancs();
    if (estCh(f.voir(), '+') || estCh(f.voir(), '-')) mod = (f.prendre() as { v: string }).v;
    else if (estCs(f.voir(), 'r')) {
      f.i++;
      mod = 'r';
    }
    let motif: string | null = null;
    if (f.accepterCs('op')) motif = optionN(f.argument());
    if (f.accepterCs('sc')) f.argument();
    const statique = f.optionnel();
    const titre = f.optionnel('(', ')');
    const etiquette = f.optionnel('<', '>');

    if (!q.ouvert) {
      // `\r` reprend le premier niveau là où la partie l'a laissé ; les sous-questions repartent.
      q.niveaux = mod === 'r' ? [q.garde[0] ?? 0] : [0];
      q.motifs = mod === 'r' && q.motifs.length ? [q.motifs[0]] : [null];
      q.ouvert = true;
    } else if (mod === '+') {
      q.niveaux.push(0);
      q.motifs.push(null);
    } else if (mod === '-' && q.niveaux.length > 1) {
      q.niveaux.pop();
      q.motifs.pop();
    }
    const niveau = q.niveaux.length - 1;
    if (motif) q.motifs[niveau] = motif;
    q.niveaux[niveau]++;
    const noms = ['enumi', 'enumii', 'enumiii', 'enumiv'];
    const m = q.motifs[niveau] ?? this.motifs[noms[niveau]] ?? '|1|';
    const Q = numero(this.motifs.enumi, q.niveaux[0]);
    const r = { Q, q: niveau >= 1 ? numero(this.motifs.enumii, q.niveaux[1], { Q }) : '', P: numero(this.motifs.parti, this.parties.parti) };
    const label = statique ? enTexte(statique).trim() : numero(m, q.niveaux[niveau], r);
    if (etiquette) this.etat.etiquettes.set(`q:${enTexte(etiquette).trim()}`, label);
    this.derniere = label;
    this.sortie.finir();
    const t = titre ? ` **${this.enLigne(titre)}**` : '';
    this.sortie.ecrire(label ? `**${label}.**${t} ` : t ? `${t} ` : '');
    if (estQuestion) this.enAttente = label;
  }

  // ---------------------------------------------------------------- listes

  private ouvrirListe(genre: Liste['genre'], motif: string) {
    // Une liste numérotée au premier niveau, hors d'une question : des paragraphes à numéro, comme le
    // préambule les compose. Dans une question, une vraie liste : ses éléments ne se lisent pas comme des questions.
    const markdown = genre !== 'num' || this.listes.length > 0 || this.questions.ouvert;
    this.listes.push({ genre, motif, n: 0, markdown });
  }
  private item(etiquette?: string) {
    const l = this.listes[this.listes.length - 1];
    if (!l) return;
    if (l.n > 0 && l.markdown) this.sortie.fermerItem();
    l.n++;
    const label = etiquette ?? (l.genre === 'num' ? numero(l.motif, l.n, { Q: this.derniere }) : '');
    if (!l.markdown) {
      this.sortie.finir();
      return this.sortie.ecrire(label ? `**${label}** ` : '');
    }
    if (l.genre === 'num' && /^\d+\.?$/.test(label)) return this.sortie.ouvrirItem(`${label.replace(/\.$/, '')}. `);
    this.sortie.ouvrirItem('- ');
    if (label) this.sortie.ecrire(`**${label}** `);
  }
  private fermerListe() {
    const l = this.listes.pop();
    if (l && l.n > 0 && l.markdown) this.sortie.fermerItem();
    this.sortie.finir();
  }
  fermerTout() {
    while (this.listes.length) this.fermerListe();
    this.fermerQuestions();
  }

  /** `\xit` : un élément — et la liste qu'il ouvre, s'il le faut. */
  xit(f: Flux) {
    let genre: Liste['genre'] = 'num';
    let mod: string | null = null;
    f.sauterBlancs();
    if (estCs(f.voir(), 'i')) {
      f.i++;
      genre = 'puce';
    } else if (estCs(f.voir(), 't')) f.i++;
    if (estCh(f.voir(), '+') || estCh(f.voir(), '-')) mod = (f.prendre() as { v: string }).v;
    let motif: string | null = null;
    if (f.accepterCs('op')) motif = optionN(f.argument());
    const statique = f.optionnel();
    const courante = this.listes[this.listes.length - 1];
    if (mod === '-') {
      this.fermerListe();
    } else if (!courante || mod === '+' || (genre === 'puce') !== (courante.genre === 'puce')) {
      if (courante && genre === 'num' && courante.genre === 'puce' && mod !== '+') {
        // `\xit` sans modificateur dans une liste à puces : un élément de cette liste.
      } else this.ouvrirListe(genre, motif ?? (this.listes.length ? '|a|.' : '|1|.'));
    }
    const l = this.listes[this.listes.length - 1];
    if (l && motif && l.n === 0) l.motif = motif;
    this.item(statique ? enTexte(statique).trim() : undefined);
  }

  /** `\exit`, `\exit-` : fermer toutes les listes, ou une par `-`. */
  exit(f: Flux) {
    let n = 0;
    while (f.accepterCh('-', false)) n++;
    if (!n) return this.fermerTout();
    for (let k = 0; k < n; k++) {
      if (this.listes.length) this.fermerListe();
      else this.fermerQuestions();
    }
  }

  // ---------------------------------------------------------------- environnements

  environnement(f: Flux) {
    const nom = enTexte(f.argument()).trim();
    const corps = corpsDe(f, nom);
    const cf = new Flux(corps);
    const s = this.sortie;
    switch (nom) {
      // Le sujet de la classe `cpgecon` : `\begin{sujet}{id}\op{…}(titre)`.
      case 'epreuve':
      case 'sujet':
      case 'probleme':
      case 'exercice':
      case 'enonce':
      case 'corrige':
      case 'exer': {
        if (nom === 'enonce' || nom === 'corrige') this.regleLAncien(enTexte(cf.argument()).trim());
        else if (nom !== 'exer') cf.argument();
        if (cf.accepterCs('op')) cf.argument();
        cf.optionnel();
        cf.optionnel('(', ')');
        cf.optionnel('<', '>');
        this.passage(cf.js.slice(cf.i));
        return this.fermerTout();
      }
      case 'solution':
      case 'solution*':
        this.enAttente = null;
        return this.solution(corps, nom === 'solution' ? this.derniere : '', nom === 'solution*');
      case 'xtheo*':
      case 'xtheo':
      case 'theorem':
      case 'theo': {
        const t = cf.optionnel('(', ')');
        return this.encadre('theorem', false, t ? this.enLigne(t) : '', cf.js.slice(cf.i));
      }
      // Les théorèmes de `cpgecon` (`\cpgenewtheorem`) : `\begin{xlemm}(de Fekete) …`.
      case 'xlemm':
      case 'xlemm*':
      case 'xprop':
      case 'xprop*':
      case 'xppte':
      case 'xppte*':
      case 'xdefi':
      case 'xdefi*':
      case 'xnota':
      case 'xnota*':
      case 'xrema':
      case 'xrema*': {
        const t = cf.optionnel('(', ')');
        return this.encadre(ENCADRE_DE_CPGECON[nom.replace('*', '')], false, t ? this.enLigne(t) : '', cf.js.slice(cf.i));
      }
      case 'mini': {
        cf.optionnel();
        const t = cf.groupe();
        cf.optionnel();
        const titre = titreDeMini(t ? this.enLigne(t) : '');
        // Une indication a son encadré à elle, jamais une remarque.
        if (titre === 'Indication') return this.encadre('indication', false, '', cf.js.slice(cf.i));
        return this.encadre('remark', false, titre, cf.js.slice(cf.i));
      }
      case 'nb':
        return this.encadre('remark', false, 'N.B.', corps);
      case 'xmath':
        return this.xmath(corps);
      case 'xalign':
        return this.xalign(corps);
      case 'align':
      case 'align*':
      case 'aligned':
        return s.maths(`\\begin{aligned}${this.maths(corps, true)}\\end{aligned}`);
      case 'flalign':
      case 'flalign*':
        return s.maths(`\\begin{aligned}${this.maths(corps, true)}\\end{aligned}`);
      case 'equation':
      case 'equation*':
      case 'gather':
      case 'gather*':
        return s.maths(this.maths(corps, true));
      case 'itemize':
      case 'description':
      case 'xitem':
      case 'enumerate':
      case 'xenum':
      case 'questions': {
        if (nom === 'questions') return this.passage(corps);
        this.ouvrirListe(nom === 'itemize' || nom === 'xitem' || nom === 'description' ? 'puce' : 'num', '|1|.');
        const g = new Flux(corps);
        if (g.accepterCs('op')) g.argument();
        this.passage(g.js.slice(g.i));
        return this.fermerListe();
      }
      case 'discussion':
        this.ouvrirListe('discussion', '');
        this.passage(corps);
        return this.fermerListe();
      case 'center':
      case 'flushleft':
      case 'flushright':
      case 'minipage':
        return this.passage(corps);
      default:
        this.inconnue(`{${nom}}`);
        return this.passage(corps);
    }
  }

  encadre(type: string, plie: boolean, titre: string, corps: readonly Jeton[]) {
    const listes = this.listes;
    this.listes = [];
    this.sortie.ouvrirEncadre(type, plie, titre);
    this.passage(corps);
    while (this.listes.length) this.fermerListe();
    this.sortie.fermerEncadre();
    this.listes = listes;
  }

  /** Un élément de `{discussion}` : `\si(…)`, `\cas{…}`, `\unite{…}`, `\imp{…}{…}`. */
  discussion(intitule: string) {
    const l = this.listes[this.listes.length - 1];
    if (!l || l.genre !== 'discussion') {
      this.sortie.finir();
      return this.sortie.ecrire(`**${intitule}** `);
    }
    if (l.n > 0) this.sortie.fermerItem();
    l.n++;
    this.sortie.ouvrirItem('- ');
    this.sortie.ecrire(`**${intitule}** `);
  }

  partie(f: Flux, niveau: 'parti' | 'partii') {
    const etoile = f.accepterCh('*', false);
    const paren = f.optionnel('(', ')');
    if (!paren) f.optionnel();
    const t = this.enLigne(paren ?? f.argument());
    this.fermerTout();
    let label = '';
    if (!etoile) {
      if (niveau === 'parti') {
        this.parties.parti++;
        this.parties.partii = 0;
      } else this.parties.partii++;
      label = numero(this.motifs[niveau], this.parties[niveau], { P: numero(this.motifs.parti, this.parties.parti) });
      label = label.charAt(0).toUpperCase() + label.slice(1);
    }
    this.sortie.titre(niveau === 'parti' ? 2 : 3, label ? `${label} — ${t}` : t);
  }

  /** `{enonce}{cen20}` : un devoir d'avant cpgekit, un seul problème (le 1), numéroté comme le kit le compose. */
  regleLAncien(cle: string) {
    if (!/^cen/.test(cle)) return;
    Object.assign(this.motifs, { parti: '|1|', partii: '|P|.|A|', enumi: '1.|1|', enumii: '|Q|.|1|' });
  }

  /** `\mini(Remarque) … \endmini` : un encadré à fin nommée, titré entre parenthèses. */
  miniAncien(f: Flux) {
    const t = f.optionnel('(', ')');
    const corps = f.jusquA((x) => estCs(x, 'endmini'));
    const titre = titreDeMini(t ? this.enLigne(t) : '');
    if (titre === 'Indication') return this.encadre('indication', false, '', corps);
    this.encadre('remark', false, titre, corps);
  }

  regleLabel(f: Flux) {
    const nom = enTexte(f.argument()).trim();
    this.motifs[nom] = enTexte(f.argument());
  }
}

// ------------------------------------------------------------------ le texte

type Geste = (this: Convertisseur, f: Flux) => void;

const ignorer = (n = 0, opt = false): Geste =>
  function (f) {
    if (opt) f.optionnel();
    for (let k = 0; k < n; k++) f.argument();
  };
const UNITES = ['fil', 'pt', 'em', 'ex', 'cm', 'mm', 'in', 'bp', 'sp', 'pc', 'dd', 'cc', 'mu'];
/** L'encadré de chaque théorème de `cpgecon` que le convertisseur connaît. */
const ENCADRE_DE_CPGECON: Record<string, string> = {
  xlemm: 'lemma',
  xprop: 'proposition',
  xppte: 'proposition',
  xdefi: 'definition',
  xnota: 'notation',
  xrema: 'remark',
};

const estLettre = (j: Jeton | undefined, c: string) => j?.k === 'ch' && j.v === c;
/** Les caractères qui suivent forment-ils ce mot ? */
const motSuivant = (f: Flux, mot: string) => [...mot].every((c, k) => estLettre(f.voir(k), c));
/**
 * Une affectation de longueur, `\parindent0pt`, `\parskip=1.5ex plus 1pt`, `\bigcenterskip=\medskipamount` :
 * le `=`, puis la valeur — un registre, ou un nombre et son unité, avec `plus`/`minus` —, tout se tait.
 */
const affecterUneLongueur: Geste = function (f) {
  f.accepterCh('=');
  const nombre = () => {
    f.sauterBlancs();
    let vu = false;
    for (let j = f.voir(); j?.k === 'ch' && /[-+0-9.,]/.test(j.v); j = f.voir()) {
      f.prendre();
      vu = true;
    }
    if (!vu) {
      if (f.voir()?.k === 'cs') f.prendre();
      return;
    }
    f.sauterBlancs();
    const j = f.voir();
    if (j?.k === 'cs') return void f.prendre();
    const unite = UNITES.find((u) => motSuivant(f, u));
    if (!unite) return;
    for (let k = 0; k < unite.length; k++) f.prendre();
    if (unite === 'fil') while (estLettre(f.voir(), 'l')) f.prendre();
  };
  nombre();
  for (const mot of ['plus', 'minus']) {
    f.sauterBlancs();
    if (motSuivant(f, mot)) {
      for (let k = 0; k < mot.length; k++) f.prendre();
      nombre();
    }
  }
};
/** Une commande de mise en page à arguments optionnels seulement, `[…]` et `(…)` en nombre quelconque : `\cpgesetfoot[…][…][…](…)(…)(…)`. */
const ignorerLesOptions: Geste = function (f) {
  while (f.optionnel() !== null || f.optionnel('(', ')') !== null);
};
const ecrire = (t: string): Geste =>
  function () {
    this.sortie.ecrire(t);
  };
const envelopper = (avant: string, apres = avant): Geste =>
  function (f) {
    this.sortie.ecrire(`${avant}${this.enLigne(f.argument())}${apres}`);
  };

function acronyme(forme: string, cle: string): string {
  const a = ACRONYMES[cle];
  if (!a) return cle;
  if (forme === 'acs') return a.court;
  if (forme === 'acsp') return `${a.court}s`;
  if (forme === 'acp' || forme === 'aclp') return a.pluriel ?? `${a.long}s`;
  if (forme === 'acf') return `${a.long} (${a.court})`;
  return a.long;
}
for (const forme of ['ac', 'acs', 'acp', 'acsp', 'acl', 'aclp', 'acf']) ACRONYMES_EN_LIGNE[forme] = (f) => acronyme(forme, enTexte(f.argument()).trim());
for (const [cs, cle] of Object.entries(RACCOURCIS)) ACRONYMES_EN_LIGNE[cs] = () => acronyme('ac', cle);

/** Un encadré à fin nommée : `\nb … \endnb`. */
const jusqua = (fin: string, type: string, titre: string): Geste =>
  function (f) {
    const corps = f.jusquA((x) => estCs(x, fin));
    this.encadre(type, false, titre, corps);
  };

const TEXTE: Record<string, Geste> = {
  '(': function (f) {
    this.sortie.ecrire(`$${traduireMaths(f.jusquA((x) => estCs(x, ')')), { etat: this.etat, display: false, taille: 0 }).trim()}$`);
  },
  '[': function (f) {
    this.sortie.maths(traduireMaths(f.jusquA((x) => estCs(x, ']')), { etat: this.etat, display: true, taille: 0 }).trim());
  },
  /** `\telmath{…}` : centrée aux formats compacts, en ligne ailleurs — et sur le site, qui n'est pas un format compact. */
  telmath: function (f) {
    this.sortie.ecrire(`$${traduireMaths(f.argument(), { etat: this.etat, display: false, taille: 0 }).trim()}$`);
  },
  '<': function (f) {
    this.formuleCentree(f);
  },
  '\\': function (f) {
    f.optionnel();
    this.sortie.ecrire('<br>');
  },
  ',': ecrire('\u202f'),
  ' ': ecrire(' '),
  begin: function (f) {
    this.environnement(f);
  },
  end: ignorer(1),
  // La structure.
  devoir: function (f) {
    f.accepterCh('*', false);
    if (f.accepterCs('op')) f.argument();
    f.argument();
    const court = f.optionnel();
    const long = f.optionnel('(', ')');
    f.optionnel('<', '>');
    this.titre = (long ?? court) ? this.enLigne((long ?? court)!) : null;
  },
  parti: function (f) {
    this.partie(f, 'parti');
  },
  wparti: function (f) {
    this.partie(f, 'parti');
  },
  partii: function (f) {
    this.partie(f, 'partii');
  },
  wpartii: function (f) {
    this.partie(f, 'partii');
  },
  section: function (f) {
    this.partie(f, 'parti');
  },
  partie: function (f) {
    this.partie(f, 'parti');
  },
  souspartie: function (f) {
    this.partie(f, 'partii');
  },
  resultat: function (f) {
    this.texteCentre(f.argument(), true);
  },
  formule: function (f) {
    this.formule(f);
  },
  mini: function (f) {
    this.miniAncien(f);
  },
  /** Une figure TikZ : l'image que la compilation à part en fera, seule sur sa ligne. */
  cpgefigure: function (f) {
    const n = Number(enTexte(f.argument()));
    this.sortie.finir();
    this.sortie.ecrire(`![[${this.nomDeFigure(n + 1)}]]`);
    this.sortie.finir();
  },
  cpgecode: function (f) {
    const n = Number(enTexte(f.argument()));
    const langage = enTexte(f.argument()).trim();
    this.sortie.code(langage, this.codes[n] ?? '');
  },
  xques: function (f) {
    this.question(f, true);
  },
  zques: function (f) {
    this.question(f, false);
  },
  xit: function (f) {
    this.xit(f);
  },
  item: function (f) {
    const l = f.optionnel();
    this.xit(new Flux(l ? [{ k: 'ch', v: '[' }, ...l, { k: 'ch', v: ']' }] : []));
  },
  exit: function (f) {
    this.exit(f);
  },
  cpgesetlabel: function (f) {
    this.regleLabel(f);
  },
  // Les encadrés à fin nommée, et les intitulés.
  nb: jusqua('endnb', 'remark', 'N.B.'),
  ind: jusqua('endind', 'indication', ''),
  minitem: function (f) {
    f.optionnel();
    this.sortie.finir();
    this.sortie.ecrire(`**${titreDeMini(this.enLigne(f.argument()))}** `);
  },
  si: function (f) {
    const c = f.optionnel('(', ')') ?? f.argument();
    this.discussion(`Si ${this.enLigne(c)}`);
  },
  cas: function (f) {
    this.discussion(`Cas où ${this.enLigne(f.argument())} :`);
  },
  unite: function (f) {
    this.discussion(this.enLigne(f.argument()));
  },
  imp: function (f) {
    const a = this.enLigne(f.argument());
    this.discussion(`${a} ⟹ ${this.enLigne(f.argument())}`);
  },
  // Le texte.
  emph: envelopper('*'),
  textit: envelopper('*'),
  textsl: envelopper('*'),
  textbf: envelopper('**'),
  textsc: envelopper(''),
  textrm: envelopper(''),
  textsf: envelopper(''),
  texttt: envelopper('`'),
  underline: envelopper(''),
  mbox: envelopper(''),
  decof: envelopper(''),
  up: envelopper('<sup>', '</sup>'),
  textsuperscript: envelopper('<sup>', '</sup>'),
  footnote: envelopper(' (', ')'),
  url: envelopper(''),
  xtor: function (f) {
    this.sortie.ecrire(this.enLigne(f.argument()));
    f.argument();
  },
  href: function (f) {
    const u = enTexte(f.argument());
    this.sortie.ecrire(`[${this.enLigne(f.argument())}](${u})`);
  },
  og: ecrire('«\u00a0'),
  fg: ecrire('\u00a0»'),
  ldots: ecrire('…'),
  dots: ecrire('…'),
  S: ecrire('§'),
  oe: ecrire('œ'),
  OE: ecrire('Œ'),
  ae: ecrire('æ'),
  ss: ecrire('ß'),
  // Les renvois.
  xeqref: function (f) {
    this.sortie.ecrire(renvoiEquation(f, this.etat));
  },
  poorref: function (f) {
    this.sortie.ecrire(renvoiQuestion(f, this.etat));
  },
  xref: function (f) {
    this.sortie.ecrire(renvoiQuestion(f, this.etat));
  },
  ref: function (f) {
    const i = f.i;
    const eq = this.etat.etiquettes.get(`eq:${enTexte(f.argument()).trim()}`);
    if (eq) return this.sortie.ecrire(eq.replace(/^\((.*)\)$/, '$1'));
    f.i = i;
    this.sortie.ecrire(renvoiQuestion(f, this.etat));
  },
  // Les accents de TeX : `\'E`, `\c c`.
  ...Object.fromEntries(
    Object.entries({ "'": '\u0301', '`': '\u0300', '^': '\u0302', '"': '\u0308', c: '\u0327' }).map(([cs, diacritique]) => [
      cs,
      function (this: Convertisseur, f: Flux) {
        const t = enTexte(f.argument());
        this.sortie.ecrire(echapper(`${t.charAt(0)}${diacritique}`.normalize('NFC') + t.slice(1)));
      },
    ])
  ),
  // Les acronymes.
  ...Object.fromEntries(
    ['ac', 'acs', 'acp', 'acsp', 'acl', 'aclp', 'acf'].map((forme) => [
      forme,
      function (this: Convertisseur, f: Flux) {
        this.sortie.ecrire(acronyme(forme, enTexte(f.argument()).trim()));
      },
    ])
  ),
  // Ce qui règle la mise en page, et rien d'autre.
  ifundef: ignorer(3),
  let: function (f) {
    f.prendre();
    f.prendre();
  },
  def: function (f) {
    f.prendre();
    f.argument();
  },
  setlength: ignorer(2),
  nom: envelopper(''),
  cpgesetenum: ignorer(2),
  // La mise en page de `cpgecon` : la décoration d'une étiquette, un ressort.
  cpgesetdeco: ignorer(2),
  cpgesetfoot: ignorerLesOptions,
  cpgesethead: ignorerLesOptions,
  bigcenterskip: affecterUneLongueur,
  parindent: affecterUneLongueur,
  parskip: affecterUneLongueur,
  everymath: ignorer(1),
  cpgesetupmath: ignorer(1, true),
  cpgesetuplists: ignorer(1),
  op: ignorer(1),
  label: ignorer(1),
  vspace: ignorer(1),
  hspace: ignorer(1),
  phantom: ignorer(1),
  ...Object.fromEntries(
    ['begingroup', 'endgroup', 'par', 'noindent', 'indent', 'smallskip', 'medskip', 'bigskip', 'clearpage', 'newpage', 'cleardoublepage', 'hfill', 'vfill', 'medskipamount', 'bigskipamount', 'smallskipamount', 'centering', 'newline', 'itshape', 'bfseries', 'upshape', 'normalfont', 'small', 'large', 'Large', 'footnotesize', 'relax', 'titre', 'linebreak', 'pagebreak', 'nopagebreak', 'allowbreak', 'compactbreak', 'xbreak', 'displaystyle', 'textstyle', 'ds', 'ts', 'unskip'].map((n) => [n, ignorer()])
  ),
};

/** `\poorref\n1`, `\xref{q}` : le numéro de la question. */
function renvoiQuestion(f: Flux, etat: Etat): string {
  f.accepterCs('r');
  const litteral = f.accepterCs('n');
  const cle = enTexte(f.argument()).trim();
  return litteral ? cle : (etat.etiquettes.get(`q:${cle}`) ?? cle);
}

/** `n=…` dans `\op{…}` — et la ponctuation de sa décoration `d=…##1.`, qui fait partie du numéro. */
function optionN(js: Jeton[]): string | null {
  const t = enTexte(js);
  const m = /(?:^|,)\s*n\s*=\s*(\{[^}]*\}|[^,]*)/.exec(t);
  if (!m) return null;
  const d = /(?:^|,)\s*d\s*=\s*[^,]*##1([^,\\{}]*)/.exec(t);
  return m[1].replace(/^\{|\}$/g, '').trim() + (d ? d[1].trim() : '');
}

/** Les intitulés de `{mini}` : `n.b` → `N.B.`. */
function titreDeMini(t: string): string {
  const x = t.trim();
  if (/^n\.?\s*b\.?$/i.test(x)) return 'N.B.';
  if (/^ind(ication)?$/i.test(x)) return 'Indication';
  return x.charAt(0).toUpperCase() + x.slice(1);
}

interface Commutateurs {
  numero: boolean;
  texte: boolean;
  cadre: boolean;
  alignement: boolean;
  gauche: Jeton[] | null;
  droite: Jeton[] | null;
}

/** Les commutateurs de `\<` : `\n`, `\t`, `\r`, puis `\lt{}`, `\rt{}`, `\lb{}`, `\al{}`, `\fr{}`, `\wd{}`, `\vs{}`. */
function commutateurs(f: Flux): Commutateurs & { etiquette?: string } {
  const sw: Commutateurs & { etiquette?: string } = { numero: false, texte: false, cadre: false, alignement: false, gauche: null, droite: null };
  for (;;) {
    f.sauterBlancs(true);
    const j = f.voir();
    if (!estCs(j)) return sw;
    if (j.v === 'n') sw.numero = true;
    else if (j.v === 't') sw.texte = true;
    else if (j.v === 'r') {
      sw.texte = true;
      sw.cadre = true;
    } else if (['lt', 'rt', 'lb', 'al', 'fr', 'wd', 'vs'].includes(j.v)) {
      f.i++;
      const a = f.groupe() ?? [];
      if (j.v === 'lt') sw.gauche = a;
      else if (j.v === 'rt') sw.droite = a;
      else if (j.v === 'lb') sw.etiquette = enTexte(a).trim();
      else if (j.v === 'al') sw.alignement = true;
      else if (j.v === 'fr') sw.cadre = true;
      continue;
    } else return sw;
    f.i++;
  }
}

/** Le corps d'un environnement, jusqu'à son `\end{…}` (les imbriqués du même nom comptés). */
function corpsDe(f: Flux, nom: string): Jeton[] {
  const out: Jeton[] = [];
  let prof = 0;
  while (!f.fini) {
    const j = f.prendre()!;
    if (estCs(j, 'begin') || estCs(j, 'end')) {
      const avant = f.i;
      const g = f.groupe();
      const n = g ? enTexte(g).trim() : '';
      if (n === nom) {
        if (estCs(j, 'end')) {
          if (prof === 0) return out;
          prof--;
        } else prof++;
      }
      f.i = avant;
    }
    out.push(j);
  }
  return out;
}

/**
 * **Les équations numérotées, d'avance** : un renvoi peut précéder sa
 * formule. Chaque `\<\n…\lb{x}…\>` reçoit son numéro, dans l'ordre. Pur.
 */
function numeroterLesEquations(js: readonly Jeton[], etat: Etat) {
  const f = new Flux(js);
  let n = 0;
  while (!f.fini) {
    const j = f.prendre()!;
    if (!estCs(j, '<')) continue;
    const sw = commutateurs(f);
    if (sw.numero) {
      n++;
      if (sw.etiquette) {
        // `\lb{r&x}` : l'étiquette `x`, une relation.
        const [genre, cle] = sw.etiquette.includes('&') ? sw.etiquette.split('&', 2) : [null, sw.etiquette];
        etat.etiquettes.set(`eq:${cle.trim()}`, `(${n})`);
        etat.etiquettes.set(`eqmot:${cle.trim()}`, genre ? (MOTS_D_ETIQUETTE[genre.trim()] ?? genre.trim()) : 'équation');
      }
    }
  }
}

/** **Les réglages d'un sujet**, lus dans sa source et celle de son maître (`\cpgesetupmath`). Pur. */
export function lireLesReglages(...sources: string[]): Partial<Reglages> {
  const r: Partial<Reglages> = {};
  for (const s of sources) {
    for (const m of s.matchAll(/\\cpgesetupmath\s*\{([\s\S]*?)\}\s*(?:\n|$)/g)) {
      const t = m[1];
      if (/transpose\s*=\s*\{?\s*(r|right|position\s*=\s*right)\b/.test(t)) r.transpose = 'droite';
      if (/transpose\s*=\s*\{?\s*(l|left|position\s*=\s*left)\b/.test(t)) r.transpose = 'gauche';
      const sp = /inner product\s*=\s*\{\s*separator\s*=\s*([^},]+)/.exec(t);
      if (sp) r.sprodSep = sp[1].trim().replace(/^\{|\}$/g, '');
      const it = /interval\s*=\s*\{\s*separator\s*=\s*([^},]+)/.exec(t);
      if (it) r.intSep = it[1].trim().replace(/^\{|\}$/g, '');
    }
  }
  return r;
}

/** **Le corps d'un document** : entre `\begin{document}` et `\end{document}`, ou tout. Pur. */
export function corpsDuDocument(source: string): string {
  const d = source.indexOf('\\begin{document}');
  const e = source.lastIndexOf('\\end{document}');
  return source.slice(d >= 0 ? d + '\\begin{document}'.length : 0, e >= 0 ? e : undefined);
}

/**
 * **Les jetons d'une source** : son corps, jusqu'à `\endinput` ; ses
 * `{lstlisting}` mis à part avant (le code garde ses blancs), et remplacés
 * par `\cpgecode{n}{langage}`. Pur.
 */
function jetonsDe(source: string, codes: string[], figures: string[] = []): Jeton[] {
  const texte = corpsDuDocument(source)
    .replace(/\\begin\{tikzpicture\}[\s\S]*?\\end\{tikzpicture\}/g, (tikz: string) => {
      figures.push(tikz);
      return `\\cpgefigure{${figures.length - 1}}`;
    })
    .replace(/\\begin\{lstlisting\}(?:\[([^\]]*)\])?[^\n]*\n([\s\S]*?)\\end\{lstlisting\}/g, (_, opts: string | undefined, code: string) => {
    const langage = /language\s*=\s*\{?([A-Za-z]+)/.exec(opts ?? '')?.[1].toLowerCase() ?? '';
    codes.push(code.replace(/\t/g, '    ').replace(/\s+$/, ''));
    return `\\cpgecode{${codes.length - 1}}{${langage}}`;
  });
  const js = sansConditions(jetons(texte));
  const fin = js.findIndex((j) => estCs(j, 'endinput'));
  return fin >= 0 ? js.slice(0, fin) : js;
}

const TITRES_DU_CORRIGE = new Set(['parti', 'partii', 'wparti', 'wpartii', 'partie', 'souspartie', 'section']);

/**
 * **Les solutions d'un corrigé à part** : ce qui suit chaque `\xsol`. Ses
 * titres sont ceux de l'énoncé, et ne s'écrivent pas ; ce qui suit un titre
 * avant le premier `\xsol` ouvre la solution suivante. Pur.
 */
function solutionsDuCorrige(js: readonly Jeton[]): Jeton[][] {
  const f = new Flux(js);
  const solutions: Jeton[][] = [];
  let courante: Jeton[] | null = null;
  let reliquat: Jeton[] = [];
  while (!f.fini) {
    const j = f.prendre()!;
    if ((estCs(j, 'begin') || estCs(j, 'end')) && enTexte(new Flux(js.slice(f.i)).groupe() ?? []).trim() === 'corrige') {
      f.groupe();
      if (estCs(j, 'begin')) f.groupe();
      continue;
    }
    if (estCs(j) && TITRES_DU_CORRIGE.has(j.v)) {
      f.accepterCh('*', false);
      if (!f.optionnel('(', ')')) f.argument();
      courante = null;
      continue;
    }
    if (estCs(j, 'xsol')) {
      courante = reliquat;
      reliquat = [];
      solutions.push(courante);
      continue;
    }
    (courante ?? reliquat).push(j);
  }
  return solutions;
}

/** **Convertir un sujet** : sa source cpgekit (fichier esclave), et son corrigé s'il est à part, en Markdown. Pur. */
export function convertir(source: string, options: Options = {}): Conversion {
  const c = new Convertisseur(options);
  const js = jetonsDe(source, c.codes, c.figures);
  if (options.corrige) c.solutions = solutionsDuCorrige(jetonsDe(options.corrige, c.codes));
  numeroterLesEquations(js, c.etat);
  c.passage(js);
  c.fermerTout();
  return {
    markdown: c.sortie.texte(),
    titre: c.titre,
    inconnues: c.inconnues,
    solutions: { posees: c.posees, restantes: c.solutions.length },
    figures: c.figures.map((source, i) => ({ nom: c.nomDeFigure(i + 1), source }))
  };
}

void estBlanc;
