/**
 * **Le rendu Markdown des éditeurs** (chantier 0.32.1) — markdown-it et
 * KaTeX (`@vscode/markdown-it-katex`), comme azprose, la formule en KaTeX
 * plutôt qu'en MathJax. Ce que l'écran montre pendant la frappe ; le PDF,
 * lui, passe par Typst.
 *
 * - `$…$` et `$$…$$` : KaTeX ; une formule fautive se montre en rouge, sans
 *   arrêter le rendu ;
 * - `![[figure.png]]` et `![légende](figure.png)` : l'image du dossier du
 *   document, si `images` la connaît ; sinon son nom (▣) ;
 * - la source d'une planche copiée de la banque ne se montre pas ;
 * - le HTML écrit passe, nettoyé (DOMPurify) : rien ne s'exécute.
 *
 * **Le mode présentation** découpe le texte en diapositives au `---` seul
 * sur sa ligne, après une ligne vide — là même où Markdown trace un filet.
 */
import MarkdownIt from 'markdown-it';
import type StateInline from 'markdown-it/lib/rules_inline/state_inline.mjs';
import markdownItKatex from '@vscode/markdown-it-katex';
import katex from 'katex';
import DOMPurify from 'dompurify';
import { sansSources } from '@/lib/sis/banque';

export interface OptionsDeRendu {
  /** Par nom de fichier du dossier : l'adresse où l'image se lit (une URL d'objet). */
  images?: ReadonlyMap<string, string>;
}

const echapper = (t: string) => t.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** `![[nom]]`, `![[nom#2]]` : une inclusion, à sa place dans la ligne. */
function inclusions(md: MarkdownIt) {
  md.inline.ruler.before('link', 'inclusion', (state: StateInline, silent: boolean) => {
    const debut = state.pos;
    if (state.src.slice(debut, debut + 3) !== '![[') return false;
    const fin = state.src.indexOf(']]', debut + 3);
    if (fin < 0) return false;
    const corps = state.src.slice(debut + 3, fin);
    if (!corps.trim() || /[[\]\n|]/.test(corps)) return false;
    if (!silent) {
      const jeton = state.push('inclusion', '', 0);
      const [nom, page] = corps.split('#');
      jeton.meta = { nom: nom.trim(), page: page?.trim() || null };
    }
    state.pos = fin + 2;
    return true;
  });
}

function moteur(options: OptionsDeRendu): MarkdownIt {
  const md = new MarkdownIt({ html: true, linkify: true, typographer: false });
  md.use(markdownItKatex, { katex, throwOnError: false, enableMathBlockInHtml: true, enableMathInlineInHtml: true });
  md.use(inclusions);
  const images = options.images;
  md.renderer.rules.inclusion = (jetons, i) => {
    const { nom, page } = jetons[i].meta as { nom: string; page: string | null };
    const url = !page ? images?.get(nom) : undefined;
    if (url) return `<img class="md-image" src="${echapper(url)}" alt="${echapper(nom)}">`;
    return `<span class="md-inclusion">▣ ${echapper(nom)}${page ? ` · p. ${echapper(page)}` : ''}</span>`;
  };
  // `![légende](figure.png)` : une image du dossier se lit à son adresse.
  const image = md.renderer.rules.image!;
  md.renderer.rules.image = (jetons, i, opts, env, self) => {
    const src = jetons[i].attrGet('src') ?? '';
    const url = images?.get(decodeURIComponent(src));
    if (url) jetons[i].attrSet('src', url);
    jetons[i].attrJoin('class', 'md-image');
    return image(jetons, i, opts, env, self);
  };
  return md;
}

/** Le texte, nettoyé pour l'écran. */
function propre(html: string): string {
  if (typeof window === 'undefined') return html;
  return DOMPurify.sanitize(html, { ADD_ATTR: ['target'], ALLOWED_URI_REGEXP: /^(?:(?:https?|mailto|blob):|[^a-z]|[a-z+.-]+(?:[^a-z+.\-:]|$))/i });
}

export function rendreMarkdown(texte: string, options: OptionsDeRendu = {}): string {
  return propre(moteur(options).render(sansSources(texte)));
}

/**
 * **Les diapositives** : le texte coupé au `---` seul sur sa ligne,
 * précédé d'une ligne vide (ou en tête) — hors des blocs de code. Pur.
 */
export function enDiapositives(texte: string): string[] {
  const diapositives: string[][] = [[]];
  let barriere: string | null = null;
  const lignes = texte.replace(/\r\n?/g, '\n').split('\n');
  lignes.forEach((ligne, i) => {
    const ouvre = /^\s*(```|~~~)/.exec(ligne);
    if (barriere) {
      if (ouvre && ouvre[1] === barriere) barriere = null;
    } else if (ouvre) {
      barriere = ouvre[1];
    } else if (/^-{3,}\s*$/.test(ligne) && (i === 0 || !lignes[i - 1].trim())) {
      diapositives.push([]);
      return;
    }
    diapositives[diapositives.length - 1].push(ligne);
  });
  return diapositives.map((l) => l.join('\n').trim()).filter((d, i, toutes) => d || toutes.length === 1);
}

export function rendreDiapositives(texte: string, options: OptionsDeRendu = {}): string[] {
  const md = moteur(options);
  return enDiapositives(sansSources(texte)).map((d) => propre(md.render(d)));
}
