/**
 * **Ce que le proxy laisse passer sans le traiter** : les routes d'API, les
 * internes de Next, et les fichiers statiques — reconnus à leur extension.
 *
 * Un chemin de Files n'est jamais un fichier statique : chacun de ses segments
 * est un nom de dossier, et un nom de dossier peut porter un point —
 * `boujaida.sadik`, `v1.2`. Pris pour un fichier, il échappait à la langue et
 * répondait 404 : le dossier s'ouvrait vide.
 */
const INTERNES = /^\/(?:api|_next)(?:\/|$)/;
const EXTENSION = /\.[^/]+$/;
const FILES = /^(?:\/[a-z]{2}(?:-[A-Za-z]{2,4})?)?\/files(?:\/|$)/;

export function ignoreParLeProxy(pathname: string): boolean {
  if (INTERNES.test(pathname)) return true;
  return EXTENSION.test(pathname) && !FILES.test(pathname);
}
