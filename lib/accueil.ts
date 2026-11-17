import { locales } from '@/i18n/routing';

/**
 * **La porte du socle** (chantier 0.12, tranché par Sadik le 23 sept. 2026).
 *
 * Après connexion, un compte arrive sur **un écran du centre** — celui qu'il
 * a choisi, ou celui de son rôle (0.12.1) —, pas sur sa boîte de réception. C'est un arbitrage sur ce qu'est le centre, pas une préférence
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
export const ACCUEIL = '/accueil';

/**
 * **Les écrans d'accueil** (chantier 0.12.1, Sadik, 7 oct.) — ce qu'on peut
 * choisir dans Paramètres › Mise en page, et rien d'autre. **L'accueil**
 * (0.08, Sadik, 2 nov.) l'est de chacun quand rien n'est choisi : il remonte
 * ce qui concerne la personne. *Élèves* n'est proposé qu'à l'administration.
 */
export const ECRANS_D_ACCUEIL = {
  accueil: ACCUEIL,
  ma_semaine: '/sis/ma-semaine',
  taches: '/sis/taches',
  publications: '/lms',
  /** Le Flux du mur (0.34), au Mur (0.60). */
  annonces: '/mur/annonces',
  /** *Relevés de l'écrit* (0.04.10) ; la clé reste, les choix déjà faits aussi. */
  classes: '/sis/releves-ecrit',
  fiche: '/sis/fiche',
  eleves: '/sis/inscriptions/eleves'
} as const;
export type EcranDAccueil = keyof typeof ECRANS_D_ACCUEIL;

/**
 * **La porte choisie** : l'écran d'accueil de la personne, s'il en est un ;
 * sinon l'accueil (0.08). Un choix d'avant 0.12.1, hors de la liste, s'y perd.
 */
export function accueilDe(choix: string | null | undefined): string {
  return choix && (Object.values(ECRANS_D_ACCUEIL) as string[]).includes(choix) ? choix : ACCUEIL;
}

/**
 * **Un écran où l'on peut revenir** : un chemin du site, hors des pages de
 * passage — la connexion et son retour, une invitation (à usage unique), les
 * Paramètres, la console. Y renvoyer mènerait à une page morte. L'accueil
 * en est un depuis 0.08 : ce n'est plus une page de passage.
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
