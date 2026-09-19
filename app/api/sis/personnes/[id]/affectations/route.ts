/**
 * **Affecter un professeur — qui enseigne quoi, et où.**
 *
 * Une affectation dit *qui enseigne quoi, dans quelle classe, quelle année*.
 * Elle ne dit pas **quand** : l'emploi du temps est un autre sujet, et c'est
 * lui qui s'appuiera sur celle-ci plutôt que l'inverse.
 *
 * **Sans cet écran, personne ne peut le faire** — ni maintenant, ni plus
 * tard : aucun autre écran ne s'occupe des affectations, et inscrire un
 * professeur sans dire ce qu'il enseigne laisse une inscription à moitié
 * faite.
 *
 * **On remplace l'année, on ne rature pas.** Le corps porte l'état voulu pour
 * une année ; ce qui n'y est plus est retiré. Les autres années ne bougent
 * pas — une affectation passée reste ce qu'elle a été.
 */
import { NextRequest, NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { affectations, classes, matieres, personnes } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { tracer } from '@/lib/sis/trace';
import { logger } from '@/lib/logger';

interface Voulue {
  matiereId?: unknown;
  classeIds?: unknown;
}

interface Corps {
  annee?: unknown;
  affectations?: unknown;
}

export async function PUT(request: NextRequest, contexte: { params: Promise<{ id: string }> }) {
  const verdict = await exigerEcran(request, 'inscriptions', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const { id } = await contexte.params;
  const corps = (await request.json().catch(() => ({}))) as Corps;
  const annee = typeof corps.annee === 'string' ? corps.annee.trim() : '';

  if (!annee) return NextResponse.json({ error: 'annee_manquante', champs: ['annee'] }, { status: 400 });

  try {
    const base = baseSis();

    const [personne] = await base.select({ id: personnes.id }).from(personnes).where(eq(personnes.id, id)).limit(1);
    // 404 et non 403 : le refus ne renseigne pas sur l'existence.
    if (!personne) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    const connues = new Set((await base.select({ id: matieres.id }).from(matieres)).map((m) => m.id));
    const classesConnues = new Set((await base.select({ id: classes.id }).from(classes)).map((c) => c.id));
    const nomsDesMatieres = new Map(
      (await base.select({ id: matieres.id, nom: matieres.nom }).from(matieres)).map((m) => [m.id, m.nom])
    );

    // Une paire (matière, classe) est unique par année : la même classe citée
    // deux fois sous la même matière est une maladresse de saisie, pas une
    // double affectation.
    const paires = new Map<string, { matiereId: string; classeId: string }>();

    for (const brute of Array.isArray(corps.affectations) ? corps.affectations : []) {
      const voulue = brute as Voulue;
      const matiereId = typeof voulue.matiereId === 'string' ? voulue.matiereId.trim() : '';

      if (!connues.has(matiereId)) {
        return NextResponse.json({ error: 'matiere_inconnue', champs: ['matiereId'] }, { status: 400 });
      }

      for (const c of Array.isArray(voulue.classeIds) ? voulue.classeIds : []) {
        const classeId = typeof c === 'string' ? c.trim() : '';

        if (!classesConnues.has(classeId)) {
          return NextResponse.json({ error: 'classe_inconnue', champs: ['classeIds'] }, { status: 400 });
        }
        paires.set(`${matiereId}|${classeId}`, { matiereId, classeId });
      }
    }

    const avant = await base
      .select({ matiereId: affectations.matiereId, classeId: affectations.classeId })
      .from(affectations)
      .where(and(eq(affectations.personneId, id), eq(affectations.annee, annee)));

    await base.transaction(async (tx) => {
      // L'année se réécrit en entier : ce qui n'est plus voulu s'en va.
      await tx.delete(affectations).where(and(eq(affectations.personneId, id), eq(affectations.annee, annee)));

      if (paires.size > 0) {
        await tx.insert(affectations).values(
          [...paires.values()].map(({ matiereId, classeId }) => ({
            id: crypto.randomUUID(),
            personneId: id,
            classeId,
            // L'ancienne colonne de texte reste remplie tant qu'elle existe :
            // elle est `NOT NULL`, et sa disparition est un autre passage.
            matiere: nomsDesMatieres.get(matiereId) ?? matiereId,
            matiereId,
            annee
          }))
        );
      }
    });

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'personne',
      objetId: id,
      detail: `affectations ${annee} : ${avant.length} → ${paires.size}`
    });

    return NextResponse.json({ annee, affectations: paires.size });
  } catch (error) {
    logger.error('SIS : les affectations n’ont pas pu s’écrire', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
