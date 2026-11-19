/**
 * GET /api/formulaires/[id]/resultats — **les résultats** (chantier 0.68),
 * pour qui gère le formulaire ou lit sa catégorie du Mur (0.15.8) : les copies (sans nom s'il est anonyme), la
 * réussite question par question. `?format=xlsx` : en classeur, le nom
 * proposé selon la règle des exports (0.04.11).
 */
import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import writeExcelFile from 'write-excel-file/node';
import { formulaires } from '@/db/schema';
import { entrer } from '@/lib/formulaires/route';
import { litLesResultats } from '@/lib/formulaires/acces';
import { resultatsDuFormulaire } from '@/lib/formulaires/en-base';
import { feuillesDesResultats, figerLesValeurs } from '@/lib/formulaires/export';
import { segment } from '@/lib/sis/nom-d-export';
import { logger } from '@/lib/logger';
import { quizFermeA } from '@/lib/lms/quiz-publie';

export const runtime = 'nodejs';

export async function GET(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const e = await entrer(request);
  if (!e.ok) return e.reponse;
  const { id } = await ctx.params;
  try {
    const [f] = await e.base.select().from(formulaires).where(eq(formulaires.id, id)).limit(1);
    if (!f || !litLesResultats(e.garde, f)) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    // Le quiz d'une publication fermée à la direction l'est aussi (0.68.4).
    if (f.espace === 'lms' && (await quizFermeA(e.base, id, e.garde.adresse))) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    const resultats = await resultatsDuFormulaire(e.base, id);
    if (!resultats) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    if (request.nextUrl.searchParams.get('format') !== 'xlsx') return NextResponse.json({ nature: f.nature, anonyme: f.anonyme, titre: f.titre, ...resultats });
    const feuilles = feuillesDesResultats(f, resultats);
    // Les résultats des formules, gardés dans le fichier pour qui ne calcule pas.
    const octets = Buffer.from(figerLesValeurs(new Uint8Array(await writeExcelFile(feuilles as never).toBuffer()), feuilles, await import('fflate')));
    const nom = `${f.nature === 'quiz' ? 'quiz' : 'formulaire'}_${segment(f.titre).slice(0, 60)}_${f.annee.slice(0, 4)}.xlsx`;
    return new NextResponse(new Uint8Array(octets), {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${nom}"`,
        'Cache-Control': 'no-store'
      }
    });
  } catch (error) {
    logger.error('Formulaires : les résultats ne se sont pas lus', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
