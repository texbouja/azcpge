import { locales } from '@/i18n/routing';

/**
 * **La porte du socle** (chantier 0.12, tranché par Sadik le 23 sept. 2026).
 *
 * Après connexion, un compte arrive sur **sa fiche**, pas sur sa boîte de
 * réception. C'est un arbitrage sur ce qu'est le centre, pas une préférence
 * d'écran : *« le centre n'est pas une messagerie à laquelle on a ajouté une
 * scolarité, c'est une scolarité qui se sert d'une messagerie »*. La porte
 * doit dire lequel des deux c'est.
 *
 * **Déclaré une fois, ici.** La page de connexion s'y réfère depuis chacun de
 * ses chemins — mot de passe, session retrouvée, connexion de développement.
 * Éparpiller le chemin dans quatre `router.push` ferait qu'on n'en
 * corrigerait que trois le jour où il change.
 *
 * **Un lien profond garde la main** : qui arrive sur une adresse précise y va,
 * la connexion ne l'en détourne pas (`redirect_after_login`). Sans quoi tout
 * lien envoyé par courrier ramènerait à la fiche de celui qui clique.
 */
export const ACCUEIL = '/sis/fiche';

/**
 * **La porte choisie** (Sadik, 4 oct.) : chacun peut entrer par un autre
 * écran de la plateforme, dans le module de son choix (Paramètres › Mise en
 * page). Un choix illisible — hors du site, ou une page qui n'en est pas une
 * — rend la porte du socle.
 */
export function accueilDe(choix: string | null | undefined): string {
  return choix && estUnePage(choix) ? choix : ACCUEIL;
}

/**
 * **Un écran où l'on peut revenir** : un chemin du site, hors des pages de
 * passage — la connexion et son retour, une invitation (à usage unique), les
 * Paramètres, la console. Y renvoyer mènerait à une page morte.
 */
export function estUnePage(chemin: string): boolean {
  if (!chemin.startsWith('/') || chemin.startsWith('//')) return false;
  return !/^\/(settings|login|admin|invitation|auth|setup)(\/|$|\?|#)/.test(sansLaLangue(chemin));
}

/**
 * **Le chemin sans sa langue** : `/en/login` → `/login`, `/fr` → `/`. Le
 * routeur du site ajoute la langue active ; un chemin qui la porte déjà
 * deviendrait `/fr/en/login`, une page qui n'existe pas (Sadik, 4 oct. :
 * déconnecté dans les Paramètres, le retour y menait).
 */
export function sansLaLangue(chemin: string): string {
  const m = chemin.match(/^\/([a-z]{2})(?=[/?#]|$)/);
  if (!m || !(locales as readonly string[]).includes(m[1])) return chemin;
  return chemin.slice(m[0].length) || '/';
}
