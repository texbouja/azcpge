/**
 * **Le lien d'un avis, réduit à un chemin de ce site** (azcpge 0.04.3).
 *
 * Un courrier du SIS ou du LMS porte la page qu'il désigne dans l'en-tête
 * `X-Azcpge-Lien` ; toucher la notification l'ouvre. Un courrier forgé
 * ailleurs pourrait y mettre n'importe quoi : seule une adresse de la même
 * origine — ou un chemin — passe, et seulement comme chemin.
 */
export function cheminDuSite(lien: string, origine: string): string | null {
  if (!lien) return null;
  try {
    const url = new URL(lien, origine);
    if (url.origin !== origine) return null;
    return `${url.pathname}${url.search}`;
  } catch {
    return null;
  }
}
