/**
 * PUT /api/sis/absences/[id] — justifier une absence, ou revenir dessus.
 *
 * **La scolarité décide, et elle seule.** Un professeur qui justifierait
 * l'absence de son propre cours serait juge et partie ; il constate, il ne
 * tranche pas. C'est l'action `justifier`, qui ne va pas aux mêmes rôles que
 * `appeler`.
 *
 * **Passé le délai, il n'y a plus rien à décider.** L'absence est comptée
 * comme non justifiée et a quitté la pile ; la route le vérifie, parce qu'un
 * écran qui ne la propose plus n'empêche pas une requête à la main. Le refus
 * se nomme, avec le délai qui l'a fermée.
 */
import { NextRequest, NextResponse } from 'next/server';
import { and, eq, sql } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { classes, matieres, personnes, presences, seances } from '@/db/schema';
import { nomAffiche } from '@/lib/sis/noms';
import { exigerEcran } from '@/lib/sis/garde';
import { dansLaPortee, porteeDeLaPersonne, tientLeTemps } from '@/lib/sis/portee';
import { lireLaConfiguration, ConfigurationIncomplete } from '@/lib/sis/configuration';
import { etatDeLAbsence } from '@/lib/sis/absences';
import { tracer } from '@/lib/sis/trace';
import { logger } from '@/lib/logger';

interface Corps {
  justifiee?: unknown;
  motif?: unknown;
  dateJustificatif?: unknown;
}

const JOUR = /^\d{4}-\d{2}-\d{2}$/;

export async function PUT(request: NextRequest, contexte: { params: Promise<{ id: string }> }) {
  const verdict = await exigerEcran(request, 'absences', 'justifier', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const { id } = await contexte.params;
  const corps = (await request.json().catch(() => ({}))) as Corps;

  const justifiee = corps.justifiee === true;
  const motif = typeof corps.motif === 'string' ? corps.motif.trim() : '';
  const dateJustificatif = typeof corps.dateJustificatif === 'string' ? corps.dateJustificatif.trim() : '';

  if (justifiee && dateJustificatif && !JOUR.test(dateJustificatif)) {
    return NextResponse.json({ error: 'date_illisible', champs: ['dateJustificatif'] }, { status: 400 });
  }

  try {
    const base = baseSis();

    const [absence] = await base
      .select({
        id: presences.id,
        etat: presences.etat,
        fin: seances.fin,
        classeId: seances.classeId
      })
      .from(presences)
      .innerJoin(seances, eq(seances.id, presences.seanceId))
      .where(and(eq(presences.id, id), eq(presences.presence, 'absent')))
      .limit(1);

    // Introuvable et non refusé : le refus ne renseigne pas sur l'existence.
    if (!absence) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    const portee = await porteeDeLaPersonne(base, garde.adresse, tientLeTemps(garde));
    if (!dansLaPortee(portee, absence.classeId)) {
      return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    }

    const configuration = await lireLaConfiguration(base);
    const etat = etatDeLAbsence(
      { etat: absence.etat, finDeSeance: absence.fin },
      configuration.fuseau,
      configuration.delaiJustificationHeures,
      new Date()
    );

    /**
     * **Le délai ferme la décision dans les deux sens.** On ne justifie plus,
     * et l'on ne défait plus non plus : revenir sur une justification après
     * coup rouvrirait une absence que le centre a déjà comptée.
     */
    if (etat === 'non_justifiee') {
      return NextResponse.json(
        { error: 'delai_passe', delaiHeures: configuration.delaiJustificationHeures },
        { status: 409 }
      );
    }

    const [moi] = await base
      .select({ id: personnes.id })
      .from(personnes)
      .where(eq(personnes.email, garde.adresse))
      .limit(1);

    await base
      .update(presences)
      .set(
        justifiee
          ? {
              etat: 'justifiee',
              justifieePar: moi?.id ?? null,
              justifieeLe: sql`now()`,
              dateJustificatif: dateJustificatif || null,
              motif: motif || null
            }
          : {
              // Décocher efface ce que la justification portait : garder un
              // motif sous une absence non justifiée ferait lire un dossier
              // là où il n'y a plus de décision.
              etat: 'constatee',
              justifieePar: null,
              justifieeLe: null,
              dateJustificatif: null,
              motif: null
            }
      )
      .where(eq(presences.id, id));

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'absence',
      objetId: id,
      detail: justifiee ? `justifiée${dateJustificatif ? ` (${dateJustificatif})` : ''}` : 'justification retirée'
    });

    return NextResponse.json({ etat: justifiee ? 'justifiee' : 'a_justifier' });
  } catch (error) {
    if (error instanceof ConfigurationIncomplete) {
      return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    }

    logger.error('SIS : la justification a échoué', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'indisponible' }, { status: 503 });
  }
}

/**
 * DELETE /api/sis/absences/[id] — **lever une absence** (0.03.4) : l'élève
 * redevient présent à la séance, comme si l'appel avait été corrigé — la
 * table ne porte que les absences, la ligne s'efface. Une
 * erreur de saisie se corrige à tout moment, délai passé compris : lever
 * n'est pas justifier. Qui justifie lève ; la trace dit qui, et quoi.
 */
export async function DELETE(request: NextRequest, contexte: { params: Promise<{ id: string }> }) {
  const verdict = await exigerEcran(request, 'absences', 'justifier', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const { id } = await contexte.params;

  try {
    const base = baseSis();
    const [absence] = await base
      .select({ classeId: seances.classeId, classe: classes.nom, debut: seances.debut, matiere: matieres.nomCourt, nom: personnes.nom, prenom: personnes.prenom })
      .from(presences)
      .innerJoin(seances, eq(seances.id, presences.seanceId))
      .innerJoin(personnes, eq(personnes.id, presences.personneId))
      .leftJoin(classes, eq(classes.id, seances.classeId))
      .leftJoin(matieres, eq(matieres.id, seances.matiereId))
      .where(and(eq(presences.id, id), eq(presences.presence, 'absent')))
      .limit(1);
    if (!absence) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    const portee = await porteeDeLaPersonne(base, garde.adresse, tientLeTemps(garde));
    if (!dansLaPortee(portee, absence.classeId)) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    // La ligne effacée revient à l'écran, entière : *Annuler* la repose telle quelle (0.96).
    const [levee] = await base.delete(presences).where(eq(presences.id, id)).returning();

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'absence',
      objetId: id,
      detail: `levée : ${nomAffiche(absence.prenom, absence.nom)} · ${absence.classe ?? '—'} · ${absence.matiere ?? '—'} ${absence.debut.slice(0, 16)}`
    });

    return NextResponse.json({ levee: true, absence: levee });
  } catch (error) {
    logger.error('SIS : l’absence ne s’est pas levée', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'indisponible' }, { status: 503 });
  }
}
