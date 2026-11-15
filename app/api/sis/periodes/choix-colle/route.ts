/**
 * **Ce que la fenêtre d'un rattrapage de colle propose** (chantier 0.22,
 * lot 4) : les groupes de colle que portent les élèves de la classe choisie,
 * ses élèves, avec leur groupe, à nommer un par un (0.22.16, lot 2), et les
 * colleurs possibles — les enseignants du centre, colleurs extérieurs
 * compris, par leur nom, sans civilité.
 */
import { NextRequest, NextResponse } from 'next/server';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { classes, inscriptions, personnes } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { groupesDeLaClasse } from '@/lib/sis/rattrapage-en-base';
import { groupesDesEleves } from '@/lib/sis/groupes-de-serie';
import { logger } from '@/lib/logger';

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'agenda', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  // Une classe, ou plusieurs (0.22.16, lot 4) : `classeIds=a,b`, ou `classeId`.
  const p = request.nextUrl.searchParams;
  const voulues = [...new Set((p.get('classeIds') ?? p.get('classeId') ?? '').split(',').map((x) => x.trim()).filter(Boolean))];

  try {
    const base = baseSis();
    const lesClasses = voulues.length
      ? await base.select({ id: classes.id, nom: classes.nom, annee: classes.annee }).from(classes).where(inArray(classes.id, voulues))
      : [];

    const colleurs = await base
      .select({ id: personnes.id, nom: personnes.nom, prenom: personnes.prenom })
      .from(personnes)
      .where(eq(personnes.statut, 'enseignant'))
      .orderBy(asc(personnes.nom), asc(personnes.prenom));

    // Des groupes G, dans une classe seule : ils n'ont de sens que dans la leur.
    const seule = lesClasses.length === 1 ? lesClasses[0] : null;
    const [lesGroupes, inscrits, groupesDe] = await Promise.all([
      seule ? groupesDeLaClasse(base, seule.id, seule.annee) : Promise.resolve([] as string[]),
      lesClasses.length
        ? base
            .select({ id: personnes.id, nom: personnes.nom, prenom: personnes.prenom, classeId: inscriptions.classeId })
            .from(inscriptions)
            .innerJoin(personnes, eq(personnes.id, inscriptions.personneId))
            .where(and(inArray(inscriptions.classeId, lesClasses.map((c) => c.id)), eq(inscriptions.annee, lesClasses[0].annee)))
            .orderBy(asc(personnes.nom), asc(personnes.prenom))
        : Promise.resolve([]),
      Promise.all(lesClasses.map((c) => groupesDesEleves(base, 'colle', c.id, c.annee)))
    ]);
    const groupeDe = new Map(groupesDe.flatMap((m) => [...m.entries()]));
    const nomDe = new Map(lesClasses.map((c) => [c.id, c.nom]));

    return NextResponse.json({
      groupes: lesGroupes,
      eleves: inscrits.map((e) => ({ id: e.id, nom: `${e.nom} ${e.prenom}`, groupe: groupeDe.get(e.id) ?? null, classe: lesClasses.length > 1 ? (nomDe.get(e.classeId) ?? null) : null })),
      colleurs: colleurs.map((c) => ({ id: c.id, nom: `${c.nom} ${c.prenom}` }))
    });
  } catch (error) {
    logger.error('SIS : les choix du rattrapage ne se sont pas lus', {
      error: error instanceof Error ? error.message : 'inconnu'
    });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
