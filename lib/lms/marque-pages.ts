/**
 * **Les marque-pages** (chantier 0.37) — ce qu'une requête en dit, vérifié.
 * Pur.
 */
const DOCUMENT = /^piece:[A-Za-z0-9_-]{1,80}$/;

/** La clé d'un document, si elle a la forme attendue (`piece:<id>`). */
export function documentLu(brut: unknown): string | null {
  return typeof brut === 'string' && DOCUMENT.test(brut) ? brut : null;
}

/** Une page, de 1 à 10 000. */
export function pageLue(brut: unknown): number | null {
  const n = typeof brut === 'number' ? brut : typeof brut === 'string' ? Number(brut) : NaN;
  return Number.isInteger(n) && n >= 1 && n <= 10_000 ? n : null;
}
