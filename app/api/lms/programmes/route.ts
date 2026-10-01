import { NextRequest, NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { classes } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { acteurDe } from '@/lib/lms/acces';
import { programmesDuCours } from '@/lib/lms/programmes';
import { echec } from '@/lib/lms/reponses';

/**
 * GET /api/lms/programmes?classe=…&matiere=… — **le programme officiel d'un
 * cours**, en entrées : ce que le cahier de textes propose quand le
 * professeur écrit le contenu du jour (chantier 0.25.1). La classe dit
 * l'année (`MP`, `MPSI`), la matière dit le programme. Vide pour une classe
 * que le corpus ne couvre pas.
 *
 * Le lisent qui écrit le cahier du cours, et la direction. Le programme est
 * public ; la route ne l'est pas davantage que le cahier qu'elle sert.
 */
export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'lms', 'consulter');
  if (!verdict.ok) return verdict.reponse;
  try {
    const acteur = await acteurDe(request, verdict.garde);
    if (!acteur) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
    const p = request.nextUrl.searchParams;
    const classeId = p.get('classe') ?? '';
    const matiereId = p.get('matiere') ?? '';
    const enseigne = acteur.enseignes.some((c) => c.classeId === classeId && c.matiereId === matiereId);
    if (!acteur.tout && !enseigne) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    const [classe] = await acteur.base
      .select({ niveau: classes.niveau })
      .from(classes)
      .where(and(eq(classes.id, classeId), eq(classes.annee, acteur.anneeCourante)))
      .limit(1);
    const programmes = classe ? programmesDuCours(matiereId, classe.niveau) : [];
    return NextResponse.json(
      {
        programmes: programmes.map((x) => x.programme.id),
        entrees: programmes.flatMap((x) => x.entrees)
      },
      // Le programme change avec une recopie du corpus, donc avec une bascule.
      { headers: { 'cache-control': 'private, max-age=3600' } }
    );
  } catch (error) {
    return echec(error);
  }
}
