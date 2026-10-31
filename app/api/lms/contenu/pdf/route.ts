import { NextRequest, NextResponse } from 'next/server';
import { leDocument, lesFiles, lireLeTexte } from '@/lib/lms/contenu';
import { piecesAComposer } from '@/lib/lms/documents-publies';
import { leCreateur, refusDuContenu } from '@/lib/lms/contenu-route';
import { sourceDuDocument } from '@/lib/sis/planche';
import { CompositionRefusee, composer } from '@/lib/sis/typst';
import { echec } from '@/lib/lms/reponses';
import { lePreambuleDuCentre } from '@/lib/lms/preambule-en-base';

/**
 * POST /api/lms/contenu/pdf — **un document, composé** (0.32) : le texte
 * que l'éditeur a sous les yeux, enregistré ou non — sans texte, celui
 * enregistré (une pièce de publication) —, avec les images de son dossier.
 * Le rendu exact, celui des planches. Rien ne s'écrit. Une racine de
 * projet (0.32.15) compose le projet entier.
 */
export async function POST(request: NextRequest) {
  try {
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const id = typeof corps.id === 'string' ? corps.id : '';
    const envoye = typeof corps.texte === 'string' ? corps.texte : null;
    if (envoye && envoye.length > 500_000) return NextResponse.json({ error: 'trop_long' }, { status: 400 });
    const c = await leCreateur(request);
    if ('reponse' in c) return c.reponse;
    const f = await lesFiles(c.acteur);
    const d = leDocument(f, id);
    const texte = envoye ?? (await lireLeTexte(c.acteur, f, id));
    // Une racine de projet (0.32.15) : tout le projet, dans l'ordre de son YAML.
    const { pieces, fichiers } = await piecesAComposer({ acteur: c.acteur, f, id: d.id, nom: d.nom, parentId: d.parentId }, texte);
    try {
      const octets = await composer(sourceDuDocument(d.nom.replace(/\.md$/i, ''), pieces, await lePreambuleDuCentre(c.acteur.base)), 'pdf', Object.keys(fichiers).length ? fichiers : undefined);
      return new NextResponse(new Uint8Array(octets), {
        headers: { 'Content-Type': 'application/pdf', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }
      });
    } catch (e) {
      if (!(e instanceof CompositionRefusee)) throw e;
      const ligne = e.detail.split('\n').find((l) => l.startsWith('error:')) ?? e.refus;
      return NextResponse.json({ error: 'composition', detail: ligne.replace(/^error:\s*/, '') }, { status: 422 });
    }
  } catch (error) {
    return refusDuContenu(error) ?? echec(error);
  }
}
