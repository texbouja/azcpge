/**
 * POST `{ ids? }` — **le relevé en classeur** (lot 14 ; Sadik, 27 déc.
 * 2026) : les copies que l'écran montre (`ids`, ses filtres ; sans `ids`,
 * toutes), rangées par nom, avec leur correcteur et leur note harmonisée
 * sur 20 — calculée sur toutes les copies du devoir, comme à l'écran. La
 * note brute n'y est pas ; la matière en titre.
 */
import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import writeExcelFile from 'write-excel-file/node';
import { matieres } from '@/db/schema';
import { laFourchette, lesCopies } from '@/lib/lms/copies-corrigees';
import { ouvrirLeReleve } from '@/lib/lms/copies-route';
import { feuilleDuReleve, nomDuReleve, notesDuDevoir } from '@/lib/lms/releve-des-copies';
import { pourAfficher } from '@/lib/sis/calcul';
import { echec } from '@/lib/lms/reponses';

export const runtime = 'nodejs';

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const r = await ouvrirLeReleve(request, id);
    if ('reponse' in r) return r.reponse;
    const corps = (await request.json().catch(() => ({}))) as { ids?: unknown };
    const ids = Array.isArray(corps.ids) ? new Set(corps.ids.filter((x): x is string => typeof x === 'string')) : null;
    const [copies, fourchette, [matiere]] = await Promise.all([
      lesCopies(r.acteur.base, id, r.correcteur.id),
      laFourchette(r.acteur.base, id),
      r.acteur.base.select({ nom: matieres.nom }).from(matieres).where(eq(matieres.id, r.publication.matiereId)).limit(1)
    ]);
    const sur20 = notesDuDevoir(copies, fourchette);
    const lignes = copies
      .filter((c) => !ids || ids.has(c.id))
      .map((c) => {
        const note = sur20.ok ? sur20.notes.get(c.id) : undefined;
        return { identifiant: c.identifiant, nom: c.nom, prenom: c.prenom, classe: c.classe, correcteur: c.correcteur, note: note === undefined ? null : pourAfficher(note) };
      });
    if (!lignes.length) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    const octets = await writeExcelFile([feuilleDuReleve(matiere?.nom ?? '', r.publication.titre, lignes)] as never).toBuffer();
    return new NextResponse(new Uint8Array(octets), {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${nomDuReleve(r.publication.titre)}"`,
        'Cache-Control': 'no-store'
      }
    });
  } catch (error) {
    return echec(error);
  }
}
