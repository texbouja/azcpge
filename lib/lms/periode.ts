/**
 * **La période regardée par la direction** (chantier 0.26) — un jour, une
 * semaine, un mois ou un trimestre, autour d'un jour de référence, et le
 * passage à la précédente ou à la suivante.
 *
 * Pur, et sans fuseau : tout se calcule sur des jours muraux `AAAA-MM-JJ`,
 * en UTC — la seule zone qu'aucune base de fuseaux ne peut avoir fausse. Le
 * jour de référence vient du serveur (le jour du centre).
 */
/** `annee` (0.22.2) : l'année scolaire, des bornes du premier trimestre à celles du dernier. */
export type GenreDePeriode = 'jour' | 'semaine' | 'mois' | 'trimestre' | 'annee';
export const GENRES_DE_PERIODE: GenreDePeriode[] = ['jour', 'semaine', 'mois', 'trimestre'];

export interface TrimestreDuCentre {
  rang: number;
  /** `AAAA-MM-JJ`. */
  debut: string;
  fin: string;
}

export interface Periode {
  genre: GenreDePeriode;
  du: string;
  au: string;
  /** Le trimestre regardé, s'il s'agit d'un trimestre. */
  rang?: number;
}

const enDate = (j: string) => new Date(Date.UTC(+j.slice(0, 4), +j.slice(5, 7) - 1, +j.slice(8, 10)));
const enJour = (d: Date) => d.toISOString().slice(0, 10);

export function decalerJour(jour: string, n: number): string {
  const d = enDate(jour);
  d.setUTCDate(d.getUTCDate() + n);
  return enJour(d);
}

/** La période d'un genre qui contient un jour. Un jour hors des trimestres prend le plus proche. */
export function periodeDe(genre: GenreDePeriode, jour: string, trimestres: TrimestreDuCentre[]): Periode {
  if (genre === 'jour') return { genre, du: jour, au: jour };
  if (genre === 'semaine') {
    const rang = (enDate(jour).getUTCDay() + 6) % 7; // lundi = 0
    const du = decalerJour(jour, -rang);
    return { genre, du, au: decalerJour(du, 6) };
  }
  if (genre === 'mois') {
    const d = enDate(jour);
    const du = enJour(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)));
    const au = enJour(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)));
    return { genre, du, au };
  }
  const ranges = [...trimestres].sort((a, b) => a.rang - b.rang);
  if (genre === 'annee') return ranges.length ? { genre, du: ranges[0].debut, au: ranges[ranges.length - 1].fin } : periodeDe('mois', jour, trimestres);
  const t =
    ranges.find((x) => jour >= x.debut && jour <= x.fin) ??
    (ranges.length ? (jour < ranges[0].debut ? ranges[0] : ranges[ranges.length - 1]) : null);
  if (!t) return periodeDe('mois', jour, trimestres);
  return { genre, du: t.debut, au: t.fin, rang: t.rang };
}

/** La période précédente (`-1`) ou suivante (`+1`), du même genre. */
export function periodeVoisine(p: Periode, sens: -1 | 1, trimestres: TrimestreDuCentre[]): Periode {
  if (p.genre === 'jour') return periodeDe('jour', decalerJour(p.du, sens), trimestres);
  if (p.genre === 'semaine') return periodeDe('semaine', decalerJour(p.du, 7 * sens), trimestres);
  if (p.genre === 'mois') return periodeDe('mois', sens < 0 ? decalerJour(p.du, -1) : decalerJour(p.au, 1), trimestres);
  // Les trimestres ne connaissent que l'année en cours : elle n'a pas de voisine.
  if (p.genre === 'annee') return p;
  const voisin = trimestres.find((t) => t.rang === (p.rang ?? 0) + sens);
  return voisin ? { genre: 'trimestre', du: voisin.debut, au: voisin.fin, rang: voisin.rang } : p;
}
