/**
 * **Ce que la fenêtre d'un rattrapage de colle propose** (chantier 0.22,
 * lot 4) : les groupes de colle que portent les élèves de la classe choisie,
 * et les colleurs possibles — les enseignants du centre, colleurs extérieurs
 * compris, par leur nom, sans civilité.
 */
import { NextRequest, NextResponse } from 'next/server';
import { asc, eq } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { classes, personnes } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { groupesDeLaClasse } from '@/lib/sis/rattrapage-en-base';
import { logger } from '@/lib/logger';

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'agenda', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const classeId = request.nextUrl.searchParams.get('classeId')?.trim() ?? '';

  try {
    const base = baseSis();
    const [classe] = classeId
      ? await base.select({ id: classes.id, annee: classes.annee }).from(classes).where(eq(classes.id, classeId)).limit(1)
      : [];

    const colleurs = await base
      .select({ id: personnes.id, nom: personnes.nom, prenom: personnes.prenom })
      .from(personnes)
      .where(eq(personnes.statut, 'enseignant'))
      .orderBy(asc(personnes.nom), asc(personnes.prenom));

    return NextResponse.json({
      groupes: classe ? await groupesDeLaClasse(base, classe.id, classe.annee) : [],
      colleurs: colleurs.map((c) => ({ id: c.id, nom: `${c.nom} ${c.prenom}` }))
    });
  } catch (error) {
    logger.error('SIS : les choix du rattrapage ne se sont pas lus', {
      error: error instanceof Error ? error.message : 'inconnu'
    });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
