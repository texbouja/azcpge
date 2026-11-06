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
 * **Les encadrés** (0.32.2) : `> [!type] Titre`, le greffon d'Obsidian que
 * prend azprose ; chacun se plie d'un clic sur son titre, `+`/`-` ou le type
 * disent son état premier (`lib/lms/encadres.ts`).
 *
 * **Bloc à bloc** (0.32.4) : la visionneuse rend le texte par blocs de tête
 * (paragraphe, liste, encadré, formule…), chacun gardé en cache par sa
 * source — après une frappe, seul le bloc touché se recompose et se nettoie.
 * Les encadrés se numérotent alors au DOM (`numeroterLesEncadres`), non par
 * compteur CSS : un bloc isolé (`content-visibility`) n'en transmet pas.
 *
 * **L'en-tête YAML** (0.32.7) ne se rend pas : ni filet, ni titre, ni
 * diapositive.
 *
 * **Le préambule du centre** (0.32.11) : ses commandes valent dans toute
 * formule (`lib/lms/preambule.ts`) ; les caches se rattachent à sa table.
 *
 * **Le mode présentation** découpe le texte en diapositives au `---` seul
 * sur sa ligne, après une ligne vide — là même où Markdown trace un filet.
 */
import MarkdownIt from 'markdown-it';
import type StateInline from 'markdown-it/lib/rules_inline/state_inline.mjs';
import type StateCore from 'markdown-it/lib/rules_core/state_core.mjs';
import markdownItKatex from '@vscode/markdown-it-katex';
import encadres from 'markdown-it-obsidian-callouts';
import { ENCADRES_INTEGRES, type TypeDEncadre } from '@/lib/lms/encadres';
import katex from 'katex';
import DOMPurify from 'dompurify';
import { sansSources } from '@/lib/sis/banque';
import { sansEntete } from '@/lib/lms/entete';
import { macrosDuPreambule } from '@/lib/lms/preambule';
import { sensDuTexte } from '@/lib/sis/sens-du-texte';
import { sansCommentaires } from '@/lib/sis/commentaires-html';
import { REPERE_D_ILLUSTRATION } from '@/lib/lms/mur-fichiers-noms';
import { lireLaTaille, type Taille } from '@/lib/sis/inclusions';
import { lireLaVideo } from '@/lib/medias/video';
import { getPathPrefix } from '@/lib/browser-navigation';

export interface OptionsDeRendu {
  /** Par nom de fichier du dossier : l'adresse où l'image se lit (une URL d'objet). */
  images?: ReadonlyMap<string, string>;
  /** Les types d'encadré du centre ; à défaut, les intégrés. */
  encadres?: readonly TypeDEncadre[];
  /**
   * Par nom de PDF : l'adresse de l'image de chaque page, dans l'ordre (0.19).
   * `![[sujet.pdf#2]]` montre la deuxième ; `![[sujet.pdf]]`, toutes.
   */
  pages?: ReadonlyMap<string, readonly string[]>;
  /** Le préambule KaTeX (`usePreambule`) ; à défaut, celui en cours. */
  macros?: Readonly<Record<string, string>>;
  /** Par nom de fichier joint : l'adresse où il se télécharge (0.66). `[le guide](guide.md)` y mène. */
  liens?: ReadonlyMap<string, string>;
}

const echapper = (t: string) => t.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/**
 * `[[page]]`, `[[page|libellé]]`, `[[page#Titre]]` : **un lien vers une page
 * du projet** (0.32.15). Le rendu ne sait pas dans quel projet il est : il
 * pose la cible, et la visionneuse d'un projet en fait un lien ; hors projet,
 * il se lit comme son libellé.
 */
function liensDePage(md: MarkdownIt) {
  md.inline.ruler.before('link', 'lien_de_page', (state: StateInline, silent: boolean) => {
    const debut = state.pos;
    if (state.src.slice(debut, debut + 2) !== '[[' || state.src[debut - 1] === '!') return false;
    const fin = state.src.indexOf(']]', debut + 2);
    if (fin < 0) return false;
    const [cible, ...libelle] = state.src.slice(debut + 2, fin).split('|');
    if (!cible.trim() || /[[\]\n]/.test(cible) || /[[\]\n]/.test(libelle.join('|'))) return false;
    if (!silent) {
      const [page, ancre] = cible.split('#');
      const jeton = state.push('lien_de_page', '', 0);
      jeton.meta = { page: page.trim(), ancre: ancre?.trim() || null, libelle: libelle.join('|').trim() || (ancre?.trim() && !page.trim() ? ancre.trim() : page.trim()) };
    }
    state.pos = fin + 2;
    return true;
  });
  md.renderer.rules.lien_de_page = (jetons, i) => {
    const { page, ancre, libelle } = jetons[i].meta as { page: string; ancre: string | null; libelle: string };
    return `<a class="md-lien-page" data-page="${echapper(page)}"${ancre ? ` data-ancre="${echapper(ancre)}"` : ''}>${echapper(libelle)}</a>`;
  };
}

/** `![[nom]]`, `![[nom#2]]`, `![[nom|300]]`, `![[nom#2|300x200]]` : une inclusion, à sa place dans la ligne (la taille : 0.32.12). */
function inclusions(md: MarkdownIt) {
  md.inline.ruler.before('link', 'inclusion', (state: StateInline, silent: boolean) => {
    const debut = state.pos;
    if (state.src.slice(debut, debut + 3) !== '![[') return false;
    const fin = state.src.indexOf(']]', debut + 3);
    if (fin < 0) return false;
    const corps = state.src.slice(debut + 3, fin);
    const [cible, ...apres] = corps.split('|');
    if (!cible.trim() || /[[\]\n|]/.test(cible) || /[[\]\n]/.test(apres.join('|'))) return false;
    if (!silent) {
      const jeton = state.push('inclusion', '', 0);
      const [nom, page] = cible.split('#');
      jeton.meta = { nom: nom.trim(), page: page?.trim() || null, taille: lireLaTaille(apres.join('|')) };
    }
    state.pos = fin + 2;
    return true;
  });
}

/**
 * **Une ligne de plusieurs images se montre en miniatures** (0.63.1) : le
 * paragraphe qui ne porte que des images — deux au moins — reçoit
 * `md-vignettes` ; la visionneuse ouvre en grand celle qu'on touche. Une
 * figure seule sur sa ligne reste à sa taille.
 */
function vignettes(state: { tokens: Array<{ type: string; content: string; children: Array<{ type: string; content: string }> | null; attrJoin: (nom: string, valeur: string) => void }> }) {
  const t = state.tokens;
  for (let i = 0; i + 1 < t.length; i++) {
    if (t[i].type !== 'paragraph_open' || t[i + 1].type !== 'inline') continue;
    const enfants = t[i + 1].children ?? [];
    const images = enfants.filter((e) => e.type === 'inclusion' || e.type === 'image').length;
    const seules = enfants.every((e) => e.type === 'inclusion' || e.type === 'image' || e.type === 'softbreak' || (e.type === 'text' && !e.content.trim()));
    if (images >= 2 && seules) t[i].attrJoin('class', 'md-vignettes');
  }
}

/**
 * **Une URL YouTube seule sur sa ligne est une vidéo** (0.67) : son
 * paragraphe devient un cadre — la vignette, que le socle sert, et le lien
 * d'origine. La visionneuse y charge le lecteur au clic seulement : rien de
 * YouTube ne se charge avant.
 */
function videos(state: { tokens: Array<{ type: string; content: string; markup: string; hidden: boolean; children: Array<{ type: string; markup: string; content: string; attrGet: (nom: string) => string | null }> | null }>; Token: new (type: string, tag: string, nesting: number) => { content: string; block: boolean; map: [number, number] | null } }) {
  const t = state.tokens;
  for (let i = 0; i + 2 < t.length; i++) {
    if (t[i].type !== 'paragraph_open' || t[i].hidden || t[i + 1].type !== 'inline' || t[i + 2].type !== 'paragraph_close') continue;
    const e = (t[i + 1].children ?? []).filter((x) => !(x.type === 'text' && !x.content.trim()) && x.type !== 'softbreak');
    if (e.length !== 3 || e[0].type !== 'link_open' || e[2].type !== 'link_close' || (e[0].markup !== 'linkify' && e[0].markup !== 'autolink')) continue;
    const href = e[0].attrGet('href') ?? '';
    const v = lireLaVideo(href);
    if (!v) continue;
    const bloc = new state.Token('html_block', '', 0);
    bloc.block = true;
    bloc.map = (t[i] as unknown as { map: [number, number] | null }).map;
    bloc.content =
      `<figure class="md-video" data-video="${v.id}" data-debut="${v.debut}">` +
      `<button type="button" class="md-video-lecture"><img class="md-video-vignette" src="${echapper(`${getPathPrefix()}/api/medias/videos/${v.id}/vignette`)}" alt="" loading="lazy"><span class="md-video-bouton" aria-hidden="true"></span></button>` +
      `<figcaption><a href="${echapper(href)}" target="_blank" rel="noopener noreferrer">${echapper(href)}</a></figcaption></figure>\n`;
    t.splice(i, 3, bloc as never);
  }
}

/**
 * **KaTeX, en cache** (0.32.3) : le rendu suit la frappe, et chaque formule
 * se recomposait à chaque touche — 96 formules, 120 ms par caractère. Une
 * formule inchangée se relit ici ; seule celle qu'on écrit se compose.
 */
const CACHE_MAX = 4000;
/** Un cache par préambule : une formule ne se relit que sous les commandes qui l'ont composée. */
const formulesPar = new WeakMap<object, Map<string, string>>();
function katexEnCache(macros: Readonly<Record<string, string>>): typeof katex {
  const formules = formulesPar.get(macros) ?? new Map<string, string>();
  formulesPar.set(macros, formules);
  return Object.assign(Object.create(katex) as typeof katex, {
    renderToString(latex: string, options?: katex.KatexOptions): string {
      const cle = `${options?.displayMode ? 'B' : 'L'}${latex}`;
      const lue = formules.get(cle);
      if (lue !== undefined) return lue;
      // Une copie par formule : un `\gdef` écrit dans l'une ne déborde pas sur la suivante.
      const html = katex.renderToString(latex, { ...options, macros: { ...macros } });
      if (formules.size >= CACHE_MAX) formules.delete(formules.keys().next().value!);
      formules.set(cle, html);
      return html;
    }
  });
}

/**
 * **Le sens d'écriture, bloc par bloc** : un paragraphe arabe se lit de
 * droite à gauche, un paragraphe français de gauche à droite, dans le même
 * texte (`sensDuTexte`, qui ne compte pas les formules). Le code garde le sien.
 */
const BLOCS_ORIENTES = new Set(['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'blockquote', 'table', 'dl']);
/** Le sens se pose sur le bloc le plus extérieur ; ses blocs intérieurs en héritent. */
function sensDEcriture(state: StateCore): void {
  const jetons = state.tokens;
  // Le texte d'un bloc : celui de son premier jeton en ligne.
  // Le texte proprement dit : ni les formules, ni les inclusions, ni les liens de page.
  const texteApres = (k: number) => {
    for (let i = k + 1; i < jetons.length; i++)
      if (jetons[i].type === 'inline') return (jetons[i].children ?? []).filter((x) => x.type === 'text').map((x) => x.content).join(' ');
    return '';
  };
  let dans = 0;
  jetons.forEach((j, k) => {
    if (!j.block) return;
    if (j.nesting === 1) {
      if (dans > 0) dans++;
      // Un encadré se rend à part, sans ses attributs : son sens va à son
      // rendu (`callout_open`), calculé sur son titre ou son texte.
      else if (j.type === 'callout_open') j.meta = { ...(j.meta ?? {}), sens: sensDuTexte(j.attrGet('data-callout-title') || texteApres(k)) };
      else if (BLOCS_ORIENTES.has(j.tag)) {
        const sens = sensDuTexte(texteApres(k));
        if (sens && !j.attrGet('dir')) j.attrSet('dir', sens);
        dans = 1;
      }
    } else if (j.nesting === -1 && dans > 0) dans--;
  });
}

function moteur(options: OptionsDeRendu): MarkdownIt {
  const md = new MarkdownIt({ html: true, linkify: true, typographer: false });
  md.use(markdownItKatex, { katex: katexEnCache(options.macros ?? macrosDuPreambule()), throwOnError: false, enableMathBlockInHtml: true, enableMathInlineInHtml: true });
  md.use(inclusions);
  md.use(liensDePage);
  md.core.ruler.push('vignettes', vignettes);
  md.core.ruler.push('videos', videos as never);
  md.core.ruler.push('sens_d_ecriture', sensDEcriture);
  // Un type du centre se nomme par son libellé ; ceux d'Obsidian gardent leur icône.
  const types = options.encadres ?? ENCADRES_INTEGRES;
  md.use(encadres, { icons: Object.fromEntries(types.map((t) => [t.nom, `<span class="callout-type-label">${echapper(t.libelle)}</span>`])) });
  // L'encadré prend le sens de son texte : posé sur sa première balise.
  const ouvrirLEncadre = md.renderer.rules.callout_open;
  if (ouvrirLEncadre) {
    md.renderer.rules.callout_open = (jetons, i, o, env, self) => {
      const html = ouvrirLEncadre(jetons, i, o, env, self);
      const sens = (jetons[i].meta as { sens?: string } | null)?.sens;
      // Sans titre écrit par l'auteur, le greffon prend le nom du type : le dire,
      // pour que l'encadré d'un résultat (`[!important]`) s'en passe (6 nov.).
      const sansTitre = jetons[i].attrGet('data-callout-title') ? '' : ' data-sans-titre';
      return html.replace(/^(\s*<[a-z]+)/, `$1${sens ? ` dir="${sens}"` : ''}${sansTitre}`);
    };
  }
  const images = options.images;
  const pages = options.pages;
  md.renderer.rules.inclusion = (jetons, i) => {
    const { nom, page, taille } = jetons[i].meta as { nom: string; page: string | null; taille: Taille | null };
    // La taille d'Obsidian, en pixels ; la colonne la borne (`max-width: 100%`).
    const style = taille ? ` style="width: ${taille.largeur}px;${taille.hauteur ? ` height: ${taille.hauteur}px; object-fit: contain;` : ''}"` : '';
    // Un PDF : la page demandée, ou toutes ; une page qui n'existe pas reste un repère.
    const lues = pages?.get(nom);
    if (lues) {
      const n = page ? Number.parseInt(page, 10) : NaN;
      const choisies = page ? (Number.isInteger(n) && n >= 1 && n <= lues.length ? [lues[n - 1]] : []) : lues;
      if (choisies.length) return choisies.map((u) => `<img class="md-image md-page-pdf" src="${echapper(u)}" alt="${echapper(nom)}"${style}>`).join('');
    }
    const url = !page ? images?.get(nom) : undefined;
    // Une figure en SVG (0.64) : dessinée au trait sombre, l'écran sombre l'inverse.
    if (url) return `<img class="md-image${/\.svg$/i.test(nom) ? ' md-figure' : ''}" src="${echapper(url)}" alt="${echapper(nom)}"${style}>`;
    // L'illustration d'une publication du Mur (0.66) : absente, elle ne montre rien.
    if (nom === REPERE_D_ILLUSTRATION) return '';
    return `<span class="md-inclusion">▣ ${echapper(nom)}${page ? ` · p. ${echapper(page)}` : ''}</span>`;
  };
  // **Une cellule de code** (0.70.1) : ```python exec — un bloc de code
  // ordinaire, marqué ; la visionneuse le rend exécutable. Sans la marque,
  // un exemple qu'on lit.
  const bloc = md.renderer.rules.fence!;
  md.renderer.rules.fence = (jetons, i, opts, env, self) => {
    const [langage, ...marques] = jetons[i].info.trim().split(/\s+/);
    if (langage !== 'python' || !marques.includes('exec')) return bloc(jetons, i, opts, env, self);
    return `<div class="md-cellule"><pre><code class="language-python">${echapper(jetons[i].content.replace(/\n$/, ''))}</code></pre></div>\n`;
  };
  // `[texte](guide.md)` : un fichier joint se télécharge à son adresse.
  const liens = options.liens;
  const lien = md.renderer.rules.link_open ?? ((jetons, i, opts, _env, self) => self.renderToken(jetons, i, opts));
  md.renderer.rules.link_open = (jetons, i, opts, env, self) => {
    const href = jetons[i].attrGet('href') ?? '';
    let nom = href;
    try {
      nom = decodeURIComponent(href);
    } catch {
      // un href mal encodé n'est pas un nom de fichier joint
    }
    const url = liens?.get(nom);
    if (url) {
      jetons[i].attrSet('href', url);
      jetons[i].attrSet('download', nom);
    }
    return lien(jetons, i, opts, env, self);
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

/**
 * **Tout encadré se plie** (comme azprose) : celui sans `+` ni `-` devient
 * un `<details>`, ouvert sauf si son type est plié par défaut — les
 * démonstrations, les solutions. Le titre qu'écrit le greffon faute d'un
 * titre (« Theorem ») s'efface devant le libellé ; un chevron dit le pliage.
 */
function plierLesEncadres(racine: DocumentFragment, types: readonly TypeDEncadre[]) {
  const doc = racine.ownerDocument ?? document;
  for (const div of Array.from(racine.querySelectorAll<HTMLDivElement>('div.callout'))) {
    const titre = div.querySelector<HTMLElement>(':scope > .callout-title');
    const contenu = div.querySelector<HTMLElement>(':scope > .callout-content');
    if (!titre || !contenu) continue;
    const type = types.find((t) => t.nom === div.dataset.callout);
    if (type?.enLigne) {
      // En ligne : le libellé, et un titre s'il y en a un, ouvrent le premier paragraphe.
      enLigne(div, titre, contenu, doc);
      continue;
    }
    const details = doc.createElement('details');
    for (const a of Array.from(div.attributes)) details.setAttribute(a.name, a.value);
    if (!type?.plie) details.setAttribute('open', '');
    const resume = doc.createElement('summary');
    resume.className = titre.className;
    resume.append(...Array.from(titre.childNodes));
    details.append(resume, contenu);
    div.replaceWith(details);
  }
  for (const det of Array.from(racine.querySelectorAll<HTMLElement>('details.callout'))) {
    const resume = det.querySelector<HTMLElement>(':scope > summary');
    if (!resume) continue;
    const nom = det.dataset.callout ?? '';
    const interieur = resume.querySelector<HTMLElement>('.callout-title-inner');
    const auto = nom.charAt(0).toUpperCase() + nom.slice(1);
    if (interieur && resume.querySelector('.callout-type-label') && interieur.textContent?.trim() === auto) interieur.textContent = '';
    resume.querySelector(':scope > .callout-fold')?.remove();
    if (!resume.querySelector('.callout-chevron')) {
      const chevron = doc.createElement('span');
      chevron.className = 'callout-chevron';
      chevron.setAttribute('aria-hidden', 'true');
      resume.append(chevron);
    }
  }
}

/** Un encadré en ligne : son titre glissé en tête du premier paragraphe, le reste tel quel. */
function enLigne(div: HTMLElement, titre: HTMLElement, contenu: HTMLElement, doc: Document) {
  div.classList.add('callout-en-ligne');
  titre.querySelector(':scope > .callout-fold')?.remove();
  const libelle = titre.querySelector<HTMLElement>('.callout-type-label');
  const interieur = titre.querySelector<HTMLElement>('.callout-title-inner');
  const nom = div.dataset.callout ?? '';
  const auto = nom.charAt(0).toUpperCase() + nom.slice(1);
  const tete = doc.createElement('span');
  tete.className = 'callout-title';
  if (libelle) tete.append(libelle);
  const t = interieur?.textContent?.trim();
  if (t && t !== auto) {
    // Un `<span>` : un `<div>` dans un paragraphe le fermerait à la relecture du HTML.
    const titreEcrit = doc.createElement('span');
    titreEcrit.className = 'callout-title-inner';
    titreEcrit.textContent = ` ${t}`;
    tete.append(titreEcrit);
  }
  let premier = contenu.firstElementChild;
  if (!premier || premier.tagName !== 'P') {
    premier = doc.createElement('p');
    contenu.prepend(premier);
  }
  premier.prepend(tete, doc.createTextNode(' '));
  titre.remove();
}

/** Le texte, nettoyé pour l'écran ; ses encadrés, pliables. */
function propre(html: string, types: readonly TypeDEncadre[]): string {
  if (typeof window === 'undefined') return html;
  const racine = DOMPurify.sanitize(html, {
    ADD_ATTR: ['target', 'open', 'download'],
    ALLOWED_URI_REGEXP: /^(?:(?:https?|mailto|blob):|[^a-z]|[a-z+.-]+(?:[^a-z+.\-:]|$))/i,
    RETURN_DOM_FRAGMENT: true
  });
  plierLesEncadres(racine, types);
  const boite = document.createElement('div');
  boite.append(racine);
  return boite.innerHTML;
}

/** Le moteur et ses blocs rendus, gardés tant que les images, les types d'encadré et le préambule restent les mêmes. */
let enCache: { images?: OptionsDeRendu['images']; liens?: OptionsDeRendu['liens']; encadres?: OptionsDeRendu['encadres']; pages?: OptionsDeRendu['pages']; macros: object; md: MarkdownIt; blocs: Map<string, string> } | null = null;
const BLOCS_MAX = 2000;
function moteurEnCache(options: OptionsDeRendu) {
  const macros = options.macros ?? macrosDuPreambule();
  if (!enCache || enCache.images !== options.images || enCache.liens !== options.liens || enCache.encadres !== options.encadres || enCache.pages !== options.pages || enCache.macros !== macros) {
    enCache = { images: options.images, liens: options.liens, encadres: options.encadres, pages: options.pages, macros, md: moteur({ ...options, macros }), blocs: new Map() };
  }
  return enCache;
}

export type GenreDeBloc = 'titre' | 'filet' | 'encadre' | 'texte';
export interface Bloc {
  /** La source du bloc : ce qui l'identifie d'un rendu à l'autre. */
  source: string;
  genre: GenreDeBloc;
  html: string;
}

/**
 * **Le texte, bloc à bloc** : un bloc par élément de tête que markdown-it
 * lit, avec ses lignes ; le HTML d'une source déjà rendue se relit.
 */
export function rendreParBlocs(texte: string, options: OptionsDeRendu = {}): Bloc[] {
  const types = options.encadres ?? ENCADRES_INTEGRES;
  const { md, blocs } = moteurEnCache(options);
  const src = sansCommentaires(sansSources(sansEntete(texte))).replace(/\r\n?/g, '\n');
  const env = {};
  const jetons = md.parse(src, env);
  const tete = jetons.filter((j) => j.level === 0 && j.nesting !== -1);
  // Un bloc sans lignes connues : le texte entier, d'un tenant.
  if (tete.some((j) => !j.map)) return [{ source: src, genre: 'texte', html: propre(md.render(src, env), types) }];
  const lignes = src.split('\n');
  return tete.map((j) => {
    const source = lignes.slice(j.map![0], j.map![1]).join('\n');
    const genre: GenreDeBloc = j.type === 'heading_open' ? 'titre' : j.type === 'hr' ? 'filet' : /^\s*>\s*\[!/.test(source) ? 'encadre' : 'texte';
    let html = blocs.get(source);
    if (html === undefined) {
      html = propre(md.render(source, env), types);
      if (blocs.size >= BLOCS_MAX) blocs.delete(blocs.keys().next().value!);
      blocs.set(source, html);
    }
    return { source, genre, html };
  });
}

/** Les numéros des encadrés, dans l'ordre du texte : un compte par numérotation. */
export function numeroterLesEncadres(racine: ParentNode, types: readonly TypeDEncadre[]) {
  const comptes: Record<string, number> = {};
  for (const d of Array.from(racine.querySelectorAll<HTMLElement>('.callout'))) {
    const t = types.find((x) => x.nom === d.dataset.callout);
    const libelle = d.querySelector<HTMLElement>(':scope > .callout-title .callout-type-label, :scope > .callout-content .callout-title .callout-type-label');
    if (!libelle) continue;
    if (!t || t.numerotation === 'aucune') {
      libelle.removeAttribute('data-numero');
      continue;
    }
    const n = String((comptes[t.numerotation] = (comptes[t.numerotation] ?? 0) + 1));
    if (libelle.dataset.numero !== n) libelle.dataset.numero = n;
  }
}

export function rendreMarkdown(texte: string, options: OptionsDeRendu = {}): string {
  return propre(moteur(options).render(sansCommentaires(sansSources(sansEntete(texte)))), options.encadres ?? ENCADRES_INTEGRES);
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
  return enDiapositives(sansCommentaires(sansSources(sansEntete(texte)))).map((d) => propre(md.render(d), options.encadres ?? ENCADRES_INTEGRES));
}
