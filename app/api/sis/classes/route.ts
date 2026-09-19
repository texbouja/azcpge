import { NextRequest, NextResponse } from 'next/server';
import { desc } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { classes } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { logger } from '@/lib/logger';

/**
 * GET /api/sis/classes — de quoi remplir un choix de classe.
 *
 * Même garde que la liste des personnes : une classe dit quels niveaux le
 * centre ouvre cette année, ce qui n'a pas à se lire de l'extérieur. Les
 * classes viennent de la reprise (lot 5) ; d'ici là, la liste est vide et le
 * formulaire inscrit sans classe, ce qui est un état licite.
 */
export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'inscriptions', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  try {
    const lignes = await baseSis()
      .select({
        id: classes.id,
        nom: classes.nom,
        niveau: classes.niveau,
        anneeDeCycle: classes.anneeDeCycle,
        annee: classes.annee
      })
      .from(classes)
      .orderBy(desc(classes.annee), classes.nom);

    return NextResponse.json({ classes: lignes });
  } catch (error) {
    logger.error('SIS : la liste des classes a échoué', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
