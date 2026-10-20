import { routing } from '@/i18n/routing';

/**
 * **Un lien d'un texte, s'il mène dans l'application** : son chemin, sans
 * la langue (le routeur remet celle de la session), avec sa requête et son
 * ancre. Nul pour un lien externe, une ancre seule, une API, un fichier
 * servi. Pur.
 *
 *   cheminInterne('/mur/sujets/mathematiques/og', 'https://az.mpstar.ma')  → '/mur/sujets/mathematiques/og'
 *   cheminInterne('https://az.mpstar.ma/fr/mur/articles', 'https://az.mpstar.ma')  → '/mur/articles'
 */
export function cheminInterne(href: string, origine: string): string | null {
  if (!href || href.startsWith('#')) return null;
  let url: URL;
  try {
    url = new URL(href, origine);
  } catch {
    return null;
  }
  if (url.origin !== new URL(origine).origin) return null;
  const langue = new RegExp(`^/(?:${routing.locales.join('|')})(?=/|$)`);
  const chemin = url.pathname.replace(langue, '') || '/';
  if (chemin.startsWith('/api/') || chemin.startsWith('/_next/')) return null;
  return `${chemin}${url.search}${url.hash}`;
}
