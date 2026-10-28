/**
 * **Les vidéos** (chantier 0.67) — pur. Une URL YouTube seule sur sa ligne
 * devient un cadre : la vignette, servie par le socle, puis, au clic
 * seulement, le lecteur en mode confidentialité renforcée. Rien de Google ne
 * se charge avant le geste du lecteur.
 */

export interface Video {
  fournisseur: 'youtube';
  /** L'identifiant YouTube, onze caractères. */
  id: string;
  /** Le départ, en secondes ; 0 : le début. */
  debut: number;
  /** L'URL telle qu'écrite : celle qu'*Ouvrir sur YouTube* ouvre. */
  url: string;
}

const ID = /^[A-Za-z0-9_-]{11}$/;
export const estUnIdentifiant = (id: string) => ID.test(id);

/** `90`, `90s`, `1m30s`, `1h2m3s` : des secondes ; 0 si illisible. */
function lireLeDepart(t: string | null): number {
  if (!t) return 0;
  if (/^\d+$/.test(t)) return Number(t);
  const m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(t);
  if (!m) return 0;
  return Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0);
}

/** **La vidéo d'une URL**, ou `null` si ce n'en est pas une qu'on sait embarquer. */
export function lireLaVideo(url: string): Video | null {
  let u: URL;
  try {
    u = new URL(url.trim());
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  const hote = u.hostname.toLowerCase().replace(/^(www|m)\./, '');
  let id: string | undefined;
  if (hote === 'youtu.be') id = u.pathname.split('/')[1];
  else if (hote === 'youtube.com' || hote === 'youtube-nocookie.com') {
    const [, genre, valeur] = u.pathname.split('/');
    if (genre === 'watch') id = u.searchParams.get('v') ?? undefined;
    else if (genre === 'shorts' || genre === 'embed' || genre === 'live') id = valeur;
  }
  if (!id || !ID.test(id)) return null;
  return { fournisseur: 'youtube', id, debut: lireLeDepart(u.searchParams.get('t') ?? u.searchParams.get('start')), url: u.toString() };
}

/**
 * **L'adresse du lecteur**, chargée au clic : le mode confidentialité
 * renforcée, sans l'API JavaScript ; `autoplay`, puisque le clic a déjà dit
 * « lire » ; `rel=0` : les suggestions de la chaîne seulement.
 */
export function adresseDuLecteur(v: Pick<Video, 'id' | 'debut'>): string {
  const p = new URLSearchParams({ autoplay: '1', rel: '0', playsinline: '1' });
  if (v.debut > 0) p.set('start', String(v.debut));
  return `https://www.youtube-nocookie.com/embed/${v.id}?${p}`;
}

/** L'origine que la CSP ouvre au cadre : celle-ci, et rien d'autre. */
export const ORIGINE_DU_LECTEUR = 'https://www.youtube-nocookie.com';
