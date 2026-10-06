import { NextRequest, NextResponse } from 'next/server';
import { colleurDuCreneau } from '@/lib/lms/planche-route';
import { enteteDeLEleve, laColle, lesPlanches } from '@/lib/lms/planche';
import { enoncesDuDepot, fichierDeLaPlanche } from '@/lib/lms/enonces';
import { lundiDe } from '@/lib/sis/colles-dates';
import { sourceDeLaPlanche, type Depot } from '@/lib/sis/planche';
import { CompositionRefusee, composer } from '@/lib/sis/typst';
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

export async function POST(request: NextRequest) {
  try {
    const { corps, fichier } = await lireLaDemande(request);
    const creneauId = typeof corps.creneauId === 'string' ? corps.creneauId : '';
    const eleveId = typeof corps.eleveId === 'string' ? corps.eleveId : '';
    const semaine = typeof corps.semaine === 'string' ? corps.semaine : '';
    const markdown = typeof corps.markdown === 'string' ? corps.markdown : '';
    const format = corps.format === 'pdf' ? 'pdf' : 'svg';
    const enFichier = corps.mode === 'fichier';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(semaine) || lundiDe(semaine) !== semaine) return NextResponse.json({ error: 'semaine_invalide' }, { status: 400 });
    if (markdown.length > SOURCE_MAX) return NextResponse.json({ error: 'planche_trop_longue' }, { status: 400 });
    if (fichier && fichier.size > FICHIER_MAX) return NextResponse.json({ error: 'fichier_trop_lourd' }, { status: 400 });

    const c = await colleurDuCreneau(request, creneauId);
    if ('reponse' in c) return c.reponse;
    const { acteur } = c;
    // Le programme de l'en-tête est celui de la semaine (0.28), jamais celui que le navigateur envoie.
    const [colle, { programme }] = await Promise.all([laColle(acteur.base, creneauId, semaine), lesPlanches(acteur.base, creneauId, semaine)]);
    const entete = colle && enteteDeLEleve(colle, eleveId, programme);
    if (!entete) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });

    let enonces: string | Depot = markdown;
    let fichiers: Record<string, Buffer> | undefined;
    if (enFichier) {
      let depose: { octets: Buffer; type: string } | null = null;
      if (fichier) depose = { octets: Buffer.from(await fichier.arrayBuffer()), type: fichier.type };
      else {
        const { planches } = await lesPlanches(acteur.base, creneauId, semaine);
        depose = await fichierDeLaPlanche(acteur, planches.find((p) => p.eleveId === eleveId)?.fichier ?? null);
      }
      if (!depose) return NextResponse.json({ error: 'fichier_absent' }, { status: 404 });
      const lu = await enoncesDuDepot(depose.octets, depose.type);
      if ('refus' in lu) {
        return lu.refus === 'pdf_illisible'
          ? NextResponse.json({ error: 'composition', detail: `PDF illisible — ${lu.detail}` }, { status: 422 })
          : NextResponse.json({ error: lu.refus }, { status: 400 });
      }
      enonces = lu.enonces;
      fichiers = lu.fichiers;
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
