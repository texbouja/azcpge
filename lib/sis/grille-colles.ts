/**
 * **La grille des colles, lue dans une requête** (chantier 0.22, lot 2).
 *
 * Pure : elle ne touche pas la base. La route s'en sert pour refuser avant
 * d'écrire, l'écran pour afficher le total des maxima — le même calcul des
 * deux côtés.
 */

export interface RubriqueSaisie {
  /** Absent pour une rubrique nouvelle. */
  id?: string;
  libelle: string;
  /** Le maximum, en texte décimal normalisé (`8`, `2.5`). */
  maximum: string;
}

export type LectureDesRubriques =
  | { ok: true; rubriques: RubriqueSaisie[] }
  | { ok: false; error: string; rang: number | null };

/** Un maximum strictement positif, deux décimales au plus, virgule acceptée. */
export function maximumLu(v: unknown): string | null {
  const brut = typeof v === 'number' ? String(v) : typeof v === 'string' ? v.trim().replace(',', '.') : '';

  if (!/^\d{1,3}(\.\d{1,2})?$/.test(brut)) return null;

  const n = Number(brut);
  return n > 0 ? String(n) : null;
}

/**
 * **Les rubriques d'une matière, telles qu'envoyées.** Libellé non vide,
 * maximum valide, aucun libellé en double (casse ignorée). Une liste vide est
 * permise : elle retire la matière de la grille.
 */
export function lireRubriques(corps: unknown): LectureDesRubriques {
  if (!Array.isArray(corps)) return { ok: false, error: 'rubriques_illisibles', rang: null };

  const vus = new Set<string>();
  const rubriques: RubriqueSaisie[] = [];

  for (const [rang, brute] of corps.entries()) {
    const r = (brute ?? {}) as Record<string, unknown>;
    const libelle = typeof r.libelle === 'string' ? r.libelle.trim() : '';

    if (!libelle) return { ok: false, error: 'rubrique_sans_libelle', rang };

    const cle = libelle.toLocaleLowerCase('fr');
    if (vus.has(cle)) return { ok: false, error: 'rubrique_en_double', rang };
    vus.add(cle);

    const maximum = maximumLu(r.maximum);
    if (maximum === null) return { ok: false, error: 'rubrique_maximum_invalide', rang };

    rubriques.push({
      ...(typeof r.id === 'string' && r.id ? { id: r.id } : {}),
      libelle,
      maximum
    });
  }

  return { ok: true, rubriques };
}

/**
 * **La note maximale d'une colle** — la somme des maxima. Calculée en
 * centièmes pour que 2,5 + 2,5 + 15 fasse 20 et non 19,999….
 */
export function totalDesMaxima(rubriques: { maximum: string | number }[]): number {
  const centiemes = rubriques.reduce((s, r) => s + Math.round(Number(r.maximum) * 100), 0);
  return centiemes / 100;
}

/** Deux noms de grille sont le même nom, casse, accents et espaces mis à part (0.22.19). Pur. */
export const memeNom = (a: string | null, b: string | null) => {
  const plie = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/g, ' ').trim().toLowerCase();
  return !!a && !!b && plie(a) === plie(b);
};
