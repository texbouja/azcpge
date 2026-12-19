import { NextResponse, type NextRequest } from 'next/server';
import { droitsSurLAnnonce, gestesSurLAnnonce, lireLAnnonce } from '@/lib/lms/annonces';
import { gestesSurLArticle, lireLArticle } from '@/lib/lms/articles';
import { leBlogueur } from '@/lib/lms/blog-route';
import { exigerLeMur, type Mur } from '@/lib/lms/mur-route';
import { tracer } from '@/lib/sis/trace';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { deposer, designerLIllustration, lesFichiers, lireLeFichier, nomDuFichier, retirer, REPERE_D_ILLUSTRATION, type Depot, type GenreDObjet, type Objet } from '@/lib/lms/mur-fichiers';
import { echec } from '@/lib/lms/reponses';

/**
 * **Les routes des fichiers du Mur** (chantier 0.66), communes aux annonces
 * (`/api/lms/mur/:id/fichiers`) et aux articles (`/api/lms/blog/:id/fichiers`) :
 * les règles de lecture et d'écriture sont celles de la publication, et rien
 * d'autre. Qui ne la lit pas reçoit 404.
 */
type Lu = { reponse: NextResponse } | { mur: Mur; objet: Objet; modifier: boolean };

async function laPublication(request: NextRequest, genre: GenreDObjet, id: string): Promise<Lu> {
  const mur = await exigerLeMur(request);
  if (!mur.ok) return { reponse: mur.reponse };
  const introuvable = { reponse: NextResponse.json({ error: 'Introuvable' }, { status: 404 }) };
  if (genre === 'annonce') {
    const annonce = await lireLAnnonce(mur.base, id);
    if (!annonce || !droitsSurLAnnonce(mur.lecteur, annonce).lire) return introuvable;
    return { mur, objet: { genre, id }, modifier: gestesSurLAnnonce(mur.lecteur, annonce).modifier };
  }
  const article = await lireLArticle(mur.base, id);
  const gestes = article ? gestesSurLArticle((await leBlogueur(mur)), article) : null;
  if (!article || !gestes?.lire) return introuvable;
  return { mur, objet: { genre, id }, modifier: gestes.modifier };
}

/** GET …/fichiers — la liste, à qui lit la publication. */
export async function listerLesFichiers(request: NextRequest, genre: GenreDObjet, id: string) {
  try {
    const lu = await laPublication(request, genre, id);
    if ('reponse' in lu) return lu.reponse;
    return NextResponse.json({ fichiers: await lesFichiers(lu.mur.base, lu.objet) });
  } catch (error) {
    return echec(error);
  }
}

/**
 * POST …/fichiers — **l'auteur** : `{ depots, retraits, illustration }`.
 * Retire d'abord, dépose ensuite, désigne l'illustration enfin (un nom, ou
 * `null` pour aucune ; absente, elle ne change pas).
 */
export async function changerLesFichiers(request: NextRequest, genre: GenreDObjet, id: string) {
  try {
    const lu = await laPublication(request, genre, id);
    if ('reponse' in lu) return lu.reponse;
    if (!lu.modifier) return NextResponse.json({ error: 'refuse' }, { status: 403 });
    const creds = await getStalwartCredentials(request);
    if (!creds) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const retraits = Array.isArray(corps.retraits) ? corps.retraits.filter((x): x is string => typeof x === 'string').slice(0, 100) : [];
    const depots: Depot[] = (Array.isArray(corps.depots) ? corps.depots : []).slice(0, 30).flatMap((d) => {
      const o = (d ?? {}) as Record<string, unknown>;
      if (typeof o.blobId !== 'string' || typeof o.nom !== 'string') return [];
      return [{ blobId: o.blobId, nom: o.nom, type: typeof o.type === 'string' ? o.type : '', ...(typeof o.compte === 'string' ? { compte: o.compte } : {}) }];
    });
    const { base } = lu.mur;
    await retirer(base, lu.objet, retraits);
    const poses = await deposer(base, creds, lu.objet, depots);
    if ('illustration' in corps) {
      const voulue = typeof corps.illustration === 'string' ? (nomDuFichier(corps.illustration) ?? corps.illustration) : null;
      await designerLIllustration(base, lu.objet, voulue);
    }
    await tracer({
      sujet: lu.mur.lecteur.adresse,
      role: lu.mur.garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: genre === 'annonce' ? 'lms_annonce_fichiers' : 'lms_article_fichiers',
      objetId: id,
      detail: `+${poses.length} −${retraits.length}`
    });
    return NextResponse.json({ fichiers: await lesFichiers(base, lu.objet) });
  } catch (error) {
    return echec(error);
  }
}

/** Le nom de fichier d'un en-tête `Content-Disposition`, lisible partout. */
export const disposition = (mode: 'inline' | 'attachment', nom: string) =>
  `${mode}; filename="${nom.replace(/[^\x20-\x7e]/g, '_').replace(/"/g, '')}"; filename*=UTF-8''${encodeURIComponent(nom)}`;

/**
 * GET …/fichiers/:nom — **le fichier**, à qui lit la publication. Une image ou
 * un PDF s'ouvre dans la page ; le reste se télécharge (`?telecharger` aussi).
 * Une politique de contenu fermée : un SVG ne s'exécute pas, même ouvert seul.
 */
export async function servirLeFichier(request: NextRequest, genre: GenreDObjet, id: string, nom: string) {
  try {
    const lu = await laPublication(request, genre, id);
    if ('reponse' in lu) return lu.reponse;
    const f = await lireLeFichier(lu.mur.base, lu.objet, nom === REPERE_D_ILLUSTRATION ? nom : decodeURIComponent(nom));
    if (!f) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    const affichable = /^(image\/(png|jpeg|webp|gif|svg\+xml)|application\/pdf)$/.test(f.type);
    const telecharger = request.nextUrl.searchParams.has('telecharger') || !affichable;
    return new NextResponse(new Uint8Array(f.octets), {
      headers: {
        'Content-Type': f.type || 'application/octet-stream',
        'Content-Disposition': disposition(telecharger ? 'attachment' : 'inline', f.nom),
        'Content-Security-Policy': "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox",
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, max-age=300'
      }
    });
  } catch (error) {
    return echec(error);
  }
}
