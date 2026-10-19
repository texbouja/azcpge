import katex from 'katex';

/**
 * **Le préambule KaTeX du centre** (chantier 0.32.11) — des commandes
 * reconnues dans toute formule comme des commandes standard : `\R` pour
 * `\mathbb{R}`. Un réglage du centre, lu par tous, écrit par
 * l'administration (*Paramètres › Préambule*).
 *
 * À l'écran, l'option `macros` de KaTeX ; au papier, des `\newcommand` en
 * tête de chaque formule, que mitex lit (éprouvé avec mitex 0.2.7).
 *
 * Les arguments s'écrivent `#1`…`#9` dans la définition ; leur nombre s'en
 * déduit, comme KaTeX le déduit.
 */
export interface Commande {
  /** `\R` : l'antislash et des lettres. */
  nom: string;
  /** `\mathbb{R}`, ou `\left|#1\right|`. */
  corps: string;
}

export const PREAMBULE_PAR_DEFAUT: readonly Commande[] = ['N', 'Z', 'Q', 'R', 'C', 'K', 'F', 'L'].map((l) => ({
  nom: `\\${l}`,
  corps: `\\mathbb{${l}}`
}));

export const COMMANDES_MAX = 100;
const NOM_MAX = 40;
const CORPS_MAX = 400;

const enCommandes = (noms: string[]) => new Set(noms.map((n) => `\\${n}`));
/** Ce qui définit : ni redéfini, ni employé dans une définition. */
const DEFINISSANTES = enCommandes(['def', 'gdef', 'edef', 'xdef', 'let', 'global', 'newcommand', 'renewcommand', 'providecommand', 'DeclareMathOperator']);
/** Ce qui structure une formule : jamais redéfini. */
const RESERVEES = new Set([...DEFINISSANTES, ...enCommandes(['begin', 'end', 'left', 'right', 'middle'])]);

/** Le nombre d'arguments : `#1`…`#n`, à la façon de KaTeX. */
export function nombreDArguments(corps: string): number {
  let n = 0;
  while (n < 9 && corps.includes(`#${n + 1}`)) n++;
  return n;
}

const commandesDe = (corps: string) => new Set(corps.match(/\\[A-Za-z]+/g) ?? []);

function accoladesEquilibrees(corps: string): boolean {
  let profondeur = 0;
  for (let i = 0; i < corps.length; i++) {
    const c = corps[i];
    if (c === '\\') {
      i++;
      continue;
    }
    if (c === '{') profondeur++;
    if (c === '}' && --profondeur < 0) return false;
  }
  return profondeur === 0;
}

/** **Un préambule recevable**, ou la raison du refus — la commande en cause en tête. */
export function refusDuPreambule(commandes: readonly Commande[]): string | null {
  if (commandes.length > COMMANDES_MAX) return `au plus ${COMMANDES_MAX} commandes`;
  const vus = new Set<string>();
  for (const { nom, corps } of commandes) {
    if (!/^\\[A-Za-z]+$/.test(nom) || nom.length > NOM_MAX) return `${nom || '(sans nom)'} : un antislash suivi de lettres`;
    if (vus.has(nom)) return `${nom} : en double`;
    vus.add(nom);
    if (RESERVEES.has(nom)) return `${nom} : réservée`;
    if (!corps.trim()) return `${nom} : définition vide`;
    if (corps.length > CORPS_MAX) return `${nom} : au plus ${CORPS_MAX} caractères`;
    if (!accoladesEquilibrees(corps)) return `${nom} : accolades déséquilibrées`;
    const n = nombreDArguments(corps);
    if (/#(?![1-9])/.test(corps) || [...corps.matchAll(/#([1-9])/g)].some((m) => Number(m[1]) > n)) return `${nom} : arguments #1 à #${Math.max(n, 1)}, sans trou`;
    for (const c of commandesDe(corps)) if (DEFINISSANTES.has(c)) return `${nom} : ${c} dans une définition`;
  }
  const cycle = cycleEntre(commandes);
  if (cycle) return `${cycle} : se définit par elle-même`;
  const macros = enMacros(commandes);
  for (const { nom, corps } of commandes) {
    const appel = nom + Array.from({ length: nombreDArguments(corps) }, () => '{x}').join('');
    try {
      katex.renderToString(appel, { throwOnError: true, macros: { ...macros } });
    } catch (e) {
      return `${nom} : ${(e instanceof Error ? e.message : String(e)).replace(/^KaTeX parse error: /, '')}`;
    }
  }
  return null;
}

/** Une commande qui s'appelle elle-même, directement ou par une autre. */
function cycleEntre(commandes: readonly Commande[]): string | null {
  const appels = new Map(commandes.map((c) => [c.nom, [...commandesDe(c.corps)]]));
  const etat = new Map<string, 'en_cours' | 'fait'>();
  const visiter = (nom: string): boolean => {
    if (etat.get(nom) === 'fait') return false;
    if (etat.get(nom) === 'en_cours') return true;
    etat.set(nom, 'en_cours');
    for (const x of appels.get(nom) ?? []) if (appels.has(x) && visiter(x)) return true;
    etat.set(nom, 'fait');
    return false;
  };
  for (const { nom } of commandes) if (visiter(nom)) return nom;
  return null;
}

/** Ce que la base garde, relu sans confiance : une liste de `{nom, corps}`, ou rien. */
export function lesCommandes(brut: unknown): Commande[] | null {
  if (!Array.isArray(brut)) return null;
  return brut
    .filter((c): c is Record<string, unknown> => typeof c === 'object' && c !== null)
    .map((c) => ({ nom: String(c.nom ?? '').trim(), corps: String(c.corps ?? '').trim() }));
}

/** Pour KaTeX : `{ '\\R': '\\mathbb{R}' }`. */
export const enMacros = (commandes: readonly Commande[]): Record<string, string> => Object.fromEntries(commandes.map((c) => [c.nom, c.corps]));

/** Pour mitex : `\newcommand{\abs}[1]{\left|#1\right|}…`, à poser en tête d'une formule. */
export const enNewcommand = (commandes: readonly Commande[]): string =>
  commandes
    .map((c) => {
      const n = nombreDArguments(c.corps);
      return `\\newcommand{${c.nom}}${n ? `[${n}]` : ''}{${c.corps}}`;
    })
    .join('');

/**
 * **Le préambule en cours, pour l'écran** : celui du centre une fois lu,
 * celui par défaut d'ici là. La table garde son identité tant qu'il ne
 * change pas — les caches du rendu s'y rattachent. KaTeX en reçoit une
 * copie par formule (`\gdef` écrit dans la table qu'on lui donne).
 */
let courant: Readonly<Record<string, string>> = Object.freeze(enMacros(PREAMBULE_PAR_DEFAUT));
const abonnes = new Set<() => void>();

export function poserLePreambule(commandes: readonly Commande[]): void {
  courant = Object.freeze(enMacros(commandes));
  for (const f of abonnes) f();
}

export const macrosDuPreambule = (): Readonly<Record<string, string>> => courant;
export function suivreLePreambule(f: () => void): () => void {
  abonnes.add(f);
  return () => abonnes.delete(f);
}
