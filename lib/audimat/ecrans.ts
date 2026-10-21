/**
 * **Partie, écran, page** (chantier 0.80, lot 4). Pur.
 *
 * Umami garde la page : son adresse exacte. L'écran est cette adresse, ses
 * identifiants effacés (« un cours du LMS ») ; la partie, son premier
 * segment (« le LMS »). Les deux se calculent ici, jamais ne se stockent :
 * un écran renommé n'a pas à réécrire le passé.
 */

/** Les parties qui ont un nom ; le reste est « autre ». */
export const PARTIES = ['mur', 'lms', 'sis', 'mail', 'calendar', 'contacts', 'files', 'settings', 'accueil', 'autre'] as const;
export type Partie = (typeof PARTIES)[number];

export function partieDe(page: string): Partie {
  const premier = page.split('/')[1] ?? '';
  if (premier === '') return 'accueil';
  return (PARTIES as readonly string[]).includes(premier) ? (premier as Partie) : 'autre';
}

/**
 * **Un segment qui identifie** plutôt qu'il ne nomme : il porte un chiffre
 * (un identifiant, une classe `mpsi1`), une adresse, ou il fait vingt
 * caractères d'un seul tenant, sans tiret.
 */
function identifie(segment: string): boolean {
  return /\d/.test(segment) || /@|%40/.test(segment) || (segment.length >= 20 && !/[-_]/.test(segment));
}

export function ecranDe(page: string): string {
  return page
    .split('/')
    .map((s) => (s && identifie(s) ? ':id' : s))
    .join('/');
}

const echapper = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** L'expression d'un écran : `:id` vaut un segment quelconque. */
export function motifDEcran(ecran: string): string {
  return ecran.split(':id').map(echapper).join('[^/]+');
}

/**
 * **Le filtre de chemin**, pour Umami (`path=re.…`) : il n'en accepte qu'un.
 * Deux parties s'additionnent, deux écrans aussi ; partie **et** écran se
 * cumulent, et comme un écran appartient à une seule partie, cela revient à
 * garder les écrans des parties retenues. `null` : aucun filtre ; `false` :
 * rien ne peut correspondre.
 */
export function filtreDeChemin(parties: string[], ecrans: string[]): string | null | false {
  if (ecrans.length > 0) {
    const gardes = parties.length > 0 ? ecrans.filter((e) => parties.includes(partieDe(e))) : ecrans;
    if (gardes.length === 0) return false;
    return `re.^(${gardes.map(motifDEcran).join('|')})$`;
  }
  if (parties.length > 0) {
    const motifs = parties.map((p) => (p === 'accueil' ? '/' : p === 'autre' ? null : `/${echapper(p)}(/.*)?`)).filter((m): m is string => m !== null);
    if (parties.includes('autre')) motifs.push(`/(?!(${PARTIES.filter((p) => p !== 'accueil' && p !== 'autre').join('|')})(/|$))[^/]+(/.*)?`);
    return `re.^(${motifs.join('|')})$`;
  }
  return null;
}

/** Une ligne de `metrics/expanded` : Umami rend parfois ses nombres en texte. */
export interface LigneUmami {
  name: string;
  pageviews: number | string;
  visitors: number | string;
  visits: number | string;
  bounces: number | string;
  totaltime: number | string;
}

export interface Mesure {
  pages: number;
  visites: number;
  temps: number;
}

export const mesureDe = (l: LigneUmami): Mesure => ({
  pages: Number(l.pageviews) || 0,
  visites: Number(l.visits) || 0,
  temps: Number(l.totaltime) || 0,
});

const ajouter = (a: Mesure, b: Mesure): Mesure => ({ pages: a.pages + b.pages, visites: a.visites + b.visites, temps: a.temps + b.temps });

export interface Ecran extends Mesure {
  ecran: string;
  partie: Partie;
  detail: Array<Mesure & { page: string }>;
}

/** Les pages regroupées par écran, les plus vus d'abord. */
export function ecransDesPages(lignes: LigneUmami[]): Ecran[] {
  const parEcran = new Map<string, Ecran>();
  for (const l of lignes) {
    const ecran = ecranDe(l.name);
    const m = mesureDe(l);
    const e = parEcran.get(ecran) ?? { ecran, partie: partieDe(l.name), pages: 0, visites: 0, temps: 0, detail: [] };
    Object.assign(e, ajouter(e, m));
    e.detail.push({ page: l.name, ...m });
    parEcran.set(ecran, e);
  }
  const ecrans = [...parEcran.values()].sort((a, b) => b.pages - a.pages);
  for (const e of ecrans) e.detail.sort((a, b) => b.pages - a.pages);
  return ecrans;
}

/**
 * **Les identifiants retenus** pour un filtre de personnes : l'intersection
 * des critères, chacun l'union de ses valeurs. `null` : aucun critère.
 */
export function personnesRetenues(criteres: Array<Set<string> | null>): Set<string> | null {
  const poses = criteres.filter((c): c is Set<string> => c !== null);
  if (poses.length === 0) return null;
  return poses.reduce((acc, c) => new Set([...acc].filter((id) => c.has(id))));
}

/**
 * **Toutes les tranches de la période**, en heure murale `AAAA-MM-JJTHH:MM` :
 * Umami tait celles où personne n'est venu, et une heure creuse est une
 * donnée. `jusqua` borne la dernière journée à l'heure présente.
 */
export function tranches(du: string, au: string, unite: 'hour' | 'day', jusqua?: string): string[] {
  const jours: string[] = [];
  for (let j = du; j <= au; j = new Date(Date.parse(`${j}T00:00:00Z`) + 86400000).toISOString().slice(0, 10)) jours.push(j);
  const toutes = unite === 'day' ? jours.map((j) => `${j}T00:00`) : jours.flatMap((j) => Array.from({ length: 24 }, (_, h) => `${j}T${String(h).padStart(2, '0')}:00`));
  return jusqua ? toutes.filter((x) => x <= jusqua) : toutes;
}
