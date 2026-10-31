/**
 * **La collecte de l'audimat** (chantier 0.80, lot 3) — ce qu'on transmet à
 * Umami d'un écran ouvert. Pur : ni réseau, ni session.
 *
 * Le socle poste chaque écran à sa propre route, qui relaie ici : le script
 * de suivi d'Umami, que les bloqueurs coupent, n'est jamais servi. La
 * personne n'y entre que par l'identifiant opaque de son compte (Sadik,
 * 21 oct.) ; l'écran Audimat seul la nomme.
 */
import { sansLaLangue } from '@/lib/accueil';

/** Les pages de passage : on y transite, on n'y fait rien. */
const DE_PASSAGE = /^\/(login|auth|invitation|setup|accueil)(\/|$)/;

/**
 * **Le chemin qui se compte** — sans langue, sans requête ni ancre, ou rien
 * pour une page de passage. La requête peut porter une recherche ou un
 * identifiant : la page se compte sans elle.
 */
export function cheminACompter(brut: unknown): string | null {
  if (typeof brut !== 'string' || !brut.startsWith('/') || brut.startsWith('//')) return null;
  const chemin = sansLaLangue(brut.split(/[?#]/)[0]).slice(0, 300) || '/';
  return DE_PASSAGE.test(chemin) ? null : chemin;
}

/** Ce que le navigateur dit de lui, borné : l'écran sert à reconnaître un téléphone. */
export interface Visite {
  chemin: string;
  precedent: string | null;
  ecran: string | null;
  langue: string | null;
  /** Arrivé par un avis — le lien d'une notification ou d'un courrier porte `depuis=avis` (0.04.8). */
  avis?: boolean;
}

export function lireVisite(corps: unknown): Visite | null {
  if (!corps || typeof corps !== 'object') return null;
  const c = corps as Record<string, unknown>;
  const chemin = cheminACompter(c.chemin);
  if (!chemin) return null;
  const court = (v: unknown, motif: RegExp) => (typeof v === 'string' && motif.test(v) ? v : null);
  return {
    chemin,
    precedent: cheminACompter(c.precedent),
    ecran: court(c.ecran, /^\d{2,5}x\d{2,5}$/),
    langue: court(c.langue, /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})?$/),
    ...(c.avis === true ? { avis: true } : {}),
  };
}

/**
 * **L'envoi à Umami** (`POST /api/send`, une page vue) : une page vue est
 * un événement sans nom. Le précédent passe en adresse d'origine, sur le
 * même hôte : Umami n'en fait pas un site référent. Une arrivée par un avis
 * porte `depuis=avis` en requête, et rien d'autre : la page se compte la même.
 */
export function envoiAUmami(visite: Visite, site: string, hote: string, personne: string) {
  return {
    type: 'event',
    payload: {
      website: site,
      hostname: hote,
      url: visite.avis ? `${visite.chemin}?depuis=avis` : visite.chemin,
      referrer: visite.precedent ? `https://${hote}${visite.precedent}` : '',
      screen: visite.ecran ?? '',
      language: visite.langue ?? '',
      id: personne,
    },
  };
}
