import { NextRequest, NextResponse } from 'next/server';
import { colleurDuCreneau } from '@/lib/lms/planche-route';
import { enteteDeLEleve, laColle, lesPlanches } from '@/lib/lms/planche';
import { lireNoeuds } from '@/lib/lms/fichiers';
import { lundiDe } from '@/lib/sis/colles-dates';
import { pagesDuPdf } from '@/lib/sis/pages-pdf';
import { sourceDeLaPlanche, type Depot } from '@/lib/sis/planche';
import { CompositionRefusee, composer } from '@/lib/sis/typst';
import { downloadFileBlob } from '@/lib/wopi/files';
import { echec } from '@/lib/lms/reponses';

/**
 * POST /api/lms/colles/planches/apercu — **la planche d'un élève, composée**
 * (0.22, lot 6), à partir de ce que le colleur a sous les yeux, enregistré
 * ou non : en SVG d'une seule page pour l'aperçu, en PDF paginé sur demande.
 * Rien ne s'écrit.
 *
 * Deux formes d'envoi :
 * - **JSON**, pour le texte : le riche arrive déjà en Markdown (le client le
 *   convertit, comme au passage d'un mode à l'autre) ;
 * - **formulaire**, pour le mode fichier : `corps` (le même JSON) et, s'il
 *   vient d'être choisi, `fichier`. Sans lui, c'est le fichier enregistré de
 *   l'élève qui se compose, relu dans le compte `lms`.
 */
const SOURCE_MAX = 200_000;
const FICHIER_MAX = 20 * 1024 * 1024;
const IMAGES: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' };

async function lireLaDemande(request: NextRequest): Promise<{ corps: Record<string, unknown>; fichier: File | null }> {
  if ((request.headers.get('content-type') ?? '').startsWith('multipart/form-data')) {
    const formulaire = await request.formData().catch(() => null);
    const brut = formulaire?.get('corps');
    const fichier = formulaire?.get('fichier');
    return {
      corps: typeof brut === 'string' ? ((JSON.parse(brut) ?? {}) as Record<string, unknown>) : {},
      fichier: fichier instanceof File ? fichier : null
    };
  }
  return { corps: (await request.json().catch(() => ({}))) as Record<string, unknown>, fichier: null };
}

/** Le fichier en octets et son genre : un PDF (reconnu à sa signature) ou une image. */
function genreDu(octets: Buffer, type: string): 'pdf' | string | null {
  if (octets.subarray(0, 5).toString('latin1') === '%PDF-') return 'pdf';
  return IMAGES[type] ?? null;
}

export async function POST(request: NextRequest) {
  try {
    const { corps, fichier } = await lireLaDemande(request);
    const creneauId = typeof corps.creneauId === 'string' ? corps.creneauId : '';
    const eleveId = typeof corps.eleveId === 'string' ? corps.eleveId : '';
    const semaine = typeof corps.semaine === 'string' ? corps.semaine : '';
    const markdown = typeof corps.markdown === 'string' ? corps.markdown : '';
    const programme = typeof corps.programme === 'string' ? corps.programme.slice(0, 2_000).trim() || null : null;
    const format = corps.format === 'pdf' ? 'pdf' : 'svg';
    const enFichier = corps.mode === 'fichier';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(semaine) || lundiDe(semaine) !== semaine) return NextResponse.json({ error: 'semaine_invalide' }, { status: 400 });
    if (markdown.length > SOURCE_MAX) return NextResponse.json({ error: 'planche_trop_longue' }, { status: 400 });
    if (fichier && fichier.size > FICHIER_MAX) return NextResponse.json({ error: 'fichier_trop_lourd' }, { status: 400 });

    const c = await colleurDuCreneau(request, creneauId);
    if ('reponse' in c) return c.reponse;
    const { acteur } = c;
    const colle = await laColle(acteur.base, creneauId, semaine);
    const entete = colle && enteteDeLEleve(colle, eleveId, programme);
    if (!entete) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });

    let enonces: string | Depot = markdown;
    let fichiers: Record<string, Buffer> | undefined;
    if (enFichier) {
      let octets: Buffer | null = null;
      let type = '';
      if (fichier) {
        octets = Buffer.from(await fichier.arrayBuffer());
        type = fichier.type;
      } else if (acteur.lmsId) {
        const { planches } = await lesPlanches(acteur.base, creneauId, semaine);
        const noeudId = planches.find((p) => p.eleveId === eleveId)?.fichier;
        const [noeud] = noeudId ? await lireNoeuds(acteur.creds, acteur.lmsId, [noeudId]) : [];
        if (noeud?.blobId) {
          const r = await downloadFileBlob(acteur.creds, acteur.lmsId, noeud.blobId, noeud.name, noeud.type ?? '');
          if (r.ok) octets = Buffer.from(await r.arrayBuffer());
          type = noeud.type ?? '';
        }
      }
      if (!octets) return NextResponse.json({ error: 'fichier_absent' }, { status: 404 });
      const genre = genreDu(octets, type);
      if (!genre) return NextResponse.json({ error: 'fichier_non_pris' }, { status: 400 });
      let pages: number | null = null;
      if (genre === 'pdf') {
        const lu = await pagesDuPdf(octets);
        if ('raison' in lu) return NextResponse.json({ error: 'composition', detail: `PDF illisible — ${lu.raison}` }, { status: 422 });
        pages = lu.pages;
      }
      const nom = `depot.${genre}`;
      enonces = { chemin: `/${nom}`, pages };
      fichiers = { [nom]: octets };
    }

    try {
      const octets = await composer(sourceDeLaPlanche(entete, enonces, format === 'svg'), format, fichiers);
      return new NextResponse(new Uint8Array(octets), {
        headers: {
          'Content-Type': format === 'pdf' ? 'application/pdf' : 'image/svg+xml',
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff'
        }
      });
    } catch (e) {
      if (!(e instanceof CompositionRefusee)) throw e;
      // Ce que Typst dit, en une ligne : la donnée qui permet de corriger.
      const ligne = e.detail.split('\n').find((l) => l.startsWith('error:')) ?? e.refus;
      return NextResponse.json({ error: 'composition', detail: ligne.replace(/^error:\s*/, '') }, { status: 422 });
    }
  } catch (error) {
    return echec(error);
  }
}
