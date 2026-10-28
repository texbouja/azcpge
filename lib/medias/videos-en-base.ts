/**
 * **Le titre et la vignette d'une vidéo** (chantier 0.67) — demandés à
 * YouTube par le serveur, **une fois par vidéo**, à la première lecture, puis
 * gardés (`medias_videos`) et servis par le socle. Le navigateur du lecteur
 * ne parle à YouTube qu'au clic sur le cadre.
 *
 * L'oEmbed de YouTube dit le titre et la vignette ; il répond 401 ou 403
 * quand l'auteur de la vidéo en refuse l'embarquement, 404 quand elle est
 * privée ou retirée : le cadre ouvre alors l'URL d'origine, sans lecteur.
 */
import { eq } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { mediasVideos } from '@/db/schema';
import { estUnIdentifiant } from '@/lib/medias/video';

type Base = ReturnType<typeof baseSis>;
type Ligne = typeof mediasVideos.$inferSelect;

/** Un mois : un titre change rarement, et une vidéo retirée finit par le dire. */
const FRAICHEUR = 30 * 24 * 3600 * 1000;
const POIDS_MAX = 1024 * 1024;
const DELAI = 5000;

async function demander(url: string): Promise<Response> {
  return fetch(url, { signal: AbortSignal.timeout(DELAI), redirect: 'error', headers: { 'Accept-Language': 'fr' } });
}

/** Ce que YouTube en dit, ou `null` si YouTube ne répond pas (rien ne se garde : on redemandera). */
async function demanderAYouTube(id: string): Promise<Omit<Ligne, 'id' | 'lueLe'> | null> {
  const page = `https://www.youtube.com/watch?v=${id}`;
  let r: Response;
  try {
    r = await demander(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(page)}`);
  } catch {
    return null;
  }
  if (r.status === 401 || r.status === 403 || r.status === 404) return { titre: null, vignette: null, vignetteType: null, integrable: false };
  if (!r.ok) return null;
  const o = (await r.json().catch(() => ({}))) as { title?: unknown; thumbnail_url?: unknown };
  const titre = typeof o.title === 'string' ? o.title.slice(0, 300) : null;
  let vignette: Buffer | null = null;
  let vignetteType: string | null = null;
  // La vignette, des serveurs d'images de YouTube seulement.
  const adresse = typeof o.thumbnail_url === 'string' ? o.thumbnail_url : '';
  if (/^https:\/\/i\.ytimg\.com\//.test(adresse)) {
    try {
      const v = await demander(adresse);
      const type = v.headers.get('content-type') ?? '';
      const octets = Buffer.from(await v.arrayBuffer());
      if (v.ok && /^image\/(jpeg|png|webp)$/.test(type) && octets.length <= POIDS_MAX) {
        vignette = octets;
        vignetteType = type;
      }
    } catch {
      // Sans vignette, le cadre garde son titre.
    }
  }
  return { titre, vignette, vignetteType, integrable: true };
}

/** **La vidéo, vue de chez nous** : gardée, sinon demandée ; `null` si on n'en sait rien. */
export async function laVideo(base: Base, id: string, maintenant = new Date()): Promise<Ligne | null> {
  if (!estUnIdentifiant(id)) return null;
  const [gardee] = await base.select().from(mediasVideos).where(eq(mediasVideos.id, id)).limit(1);
  if (gardee && maintenant.getTime() - gardee.lueLe.getTime() < FRAICHEUR) return gardee;
  const lue = await demanderAYouTube(id);
  if (!lue) return gardee ?? null;
  const ligne = { id, ...lue, lueLe: maintenant };
  await base.insert(mediasVideos).values(ligne).onConflictDoUpdate({ target: mediasVideos.id, set: { ...lue, lueLe: maintenant } });
  return ligne;
}
