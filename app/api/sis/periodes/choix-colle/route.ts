/**
 * **Ce que la fenêtre d'un rattrapage de colle propose** (chantier 0.22,
 * lot 4) : les groupes de colle que portent les élèves de la classe choisie,
 * ses élèves, avec leur groupe, à nommer un par un (0.22.16, lot 2), et les
 * colleurs possibles — les enseignants du centre, colleurs extérieurs
 * compris, par leur nom, sans civilité.
 */
import { NextRequest, NextResponse } from 'next/server';
import { and, asc, eq } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { classes, inscriptions, personnes } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { groupesDeLaClasse } from '@/lib/sis/rattrapage-en-base';
import { groupesDesEleves } from '@/lib/sis/groupes-de-serie';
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

    const [lesGroupes, inscrits, groupeDe] = classe
      ? await Promise.all([
          groupesDeLaClasse(base, classe.id, classe.annee),
          base
            .select({ id: personnes.id, nom: personnes.nom, prenom: personnes.prenom })
            .from(inscriptions)
            .innerJoin(personnes, eq(personnes.id, inscriptions.personneId))
            .where(and(eq(inscriptions.classeId, classe.id), eq(inscriptions.annee, classe.annee)))
            .orderBy(asc(personnes.nom), asc(personnes.prenom)),
          groupesDesEleves(base, 'colle', classe.id, classe.annee)
        ])
      : [[], [], new Map<string, string>()];

    return NextResponse.json({
      groupes: lesGroupes,
      eleves: inscrits.map((e) => ({ id: e.id, nom: `${e.nom} ${e.prenom}`, groupe: groupeDe.get(e.id) ?? null })),
      colleurs: colleurs.map((c) => ({ id: c.id, nom: `${c.nom} ${c.prenom}` }))
    });
  } catch (error) {
    logger.error('SIS : les choix du rattrapage ne se sont pas lus', {
      error: error instanceof Error ? error.message : 'inconnu'
    });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
