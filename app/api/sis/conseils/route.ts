/**
 * **Les conseils de classe** (chantier 0.04, lot 7, règles 15 à 17).
 *
 * **Un conseil naît dans l'agenda**, et sa sélection de classes est
 * auto-suffisante : elle décide du périmètre du rang comme des grilles qu'on
 * peut charger. Rien de cela n'a à vivre ici.
 *
 * `GET` liste les conseils de l'année, avec leur état et leur décompte.
 * `POST` en ouvre un sur un événement d'agenda de nature `conseil`.
 */
import { NextRequest, NextResponse } from 'next/server';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { conseils, conseilsValidations, periodes, personnes, trimestres } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { dansLaPortee, porteeDeLaPersonne, tientLeTemps } from '@/lib/sis/portee';
import { chargesDuConseil, classesDuConseil, enTeteDuConseil } from '@/lib/sis/conseil-en-base';
import { filiereDuConseil } from '@/lib/sis/conseil';
import { decompter } from '@/lib/sis/cloture';
import { trimestreDuJour } from '@/lib/sis/devoir';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { tracer } from '@/lib/sis/trace';
import { logger } from '@/lib/logger';

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'conseils', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;

  try {
    const base = baseSis();
    const configuration = await lireLaConfiguration(base);
    const annee = anneeScolaire(jourDuCentre(new Date(), configuration.fuseau));
    const portee = await porteeDeLaPersonne(base, garde.adresse, tientLeTemps(garde));

    /** Les événements d'agenda de nature `conseil` — c'est d'eux qu'ils naissent. */
    const evenements = await base
      .select({
        periodeId: periodes.id,
        libelle: periodes.libelle,
        jour: periodes.debutLe,
        conseilId: conseils.id,
        etat: conseils.etat,
        exception: conseils.exception,
        trimestre: conseils.trimestre,
        poidsAppele: conseils.poidsAppele,
        poidsAtteint: conseils.poidsAtteint,
        closLe: conseils.closLe
      })
      .from(periodes)
      .leftJoin(conseils, eq(conseils.periodeId, periodes.id))
      .where(and(eq(periodes.type, 'conseil'), eq(periodes.annee, annee)))
      .orderBy(asc(periodes.debutLe));

    const bornes = await base
      .select({ id: trimestres.id, rang: trimestres.rang, debut: trimestres.debut, fin: trimestres.fin })
      .from(trimestres)
      .where(eq(trimestres.annee, annee))
      .orderBy(asc(trimestres.rang));

    const ouverts = evenements.filter((e) => e.conseilId).map((e) => e.conseilId!);

    const validations = ouverts.length
      ? await base
          .select({
            conseilId: conseilsValidations.conseilId,
            personneId: conseilsValidations.personneId,
            preside: conseilsValidations.preside
          })
          .from(conseilsValidations)
          .where(inArray(conseilsValidations.conseilId, ouverts))
      : [];

    const lignes = [];

    for (const e of evenements) {
      const sesClasses = await classesDuConseil(base, e.periodeId);

      /**
       * **Hors portée, on ne montre pas.** Un conseil dont aucune classe ne
       * regarde la personne n'a pas à figurer dans sa liste.
       */
      if (!portee.toutes && !sesClasses.some((c) => dansLaPortee(portee, c.id))) continue;

      const enTete = e.conseilId ? await enTeteDuConseil(base, e.conseilId) : [];

      lignes.push({
        periodeId: e.periodeId,
        libelle: e.libelle,
        jour: e.jour,
        classes: sesClasses.map((c) => c.nom),
        classeIds: sesClasses.map((c) => c.id),
        /** C'est elle qui dit quelles grilles s'offrent au chargement (règle 15). */
        filiere: filiereDuConseil(sesClasses.map((c) => c.niveau)),
        trimestre: e.trimestre ?? trimestreDuJour(e.jour, bornes)?.rang ?? null,
        conseilId: e.conseilId,
        etat: e.etat ?? null,
        exception: e.exception ?? false,
        matieres: enTete.length,
        /** Où en est la clôture — c'est ce qu'on vient voir sur la liste. */
        decompte: e.conseilId
          ? decompter({
              charges: await chargesDuConseil(base, {
                annee,
                classeIds: sesClasses.map((c) => c.id),
                enTete
              }),
              valide: new Set(
                validations
                  .filter((v) => v.conseilId === e.conseilId && !v.preside)
                  .map((v) => v.personneId)
              ),
              exception: e.exception ?? false,
              directionAValide: validations.some((v) => v.conseilId === e.conseilId && v.preside)
            })
          : null,
        closLe: e.closLe ? e.closLe.toISOString() : null
      });
    }

    return NextResponse.json({
      annee,
      conseils: lignes,
      peutTenir: garde.peut('conseils', 'tenir')
    });
  } catch (error) {
    if (error instanceof ConfigurationIncomplete) {
      return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    }

    logger.error('SIS : les conseils ne se sont pas lus', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}

/**
 * **POST — ouvrir un conseil sur un événement d'agenda.**
 *
 * Il naît là et nulle part ailleurs (règle 15) : l'événement porte déjà la
 * date, qui donne le trimestre, et la sélection de classes, qui donne le
 * périmètre. Ouvrir, c'est donc reconnaître ce qui est déjà décidé.
 */
export async function POST(request: NextRequest) {
  const verdict = await exigerEcran(request, 'conseils', 'tenir', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const periodeId = typeof corps.periodeId === 'string' ? corps.periodeId.trim() : '';

  try {
    const base = baseSis();
    const configuration = await lireLaConfiguration(base);
    const annee = anneeScolaire(jourDuCentre(new Date(), configuration.fuseau));

    const [periode] = await base.select().from(periodes).where(eq(periodes.id, periodeId)).limit(1);
    if (!periode) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    // **Un conseil se tient sur un conseil.** Ouvrir sur un DS donnerait une
    // délibération que rien ne rattache au métier.
    if (periode.type !== 'conseil') {
      return NextResponse.json({ error: 'nature_non_conseil', nature: periode.type }, { status: 409 });
    }

    const sesClasses = await classesDuConseil(base, periodeId);

    // **Sans classe, personne à délibérer.** Le périmètre du rang serait vide.
    if (sesClasses.length === 0) {
      return NextResponse.json({ error: 'sans_classe' }, { status: 409 });
    }

    const bornes = await base
      .select({ id: trimestres.id, rang: trimestres.rang, debut: trimestres.debut, fin: trimestres.fin })
      .from(trimestres)
      .where(eq(trimestres.annee, periode.annee))
      .orderBy(asc(trimestres.rang));

    const trimestre = trimestreDuJour(periode.debutLe, bornes);

    // Hors de l'année scolaire, pas de trimestre — donc aucune colonne de
    // bulletin où aller (règle 8).
    if (!trimestre) {
      return NextResponse.json({ error: 'hors_annee_scolaire', jour: periode.debutLe }, { status: 409 });
    }

    const [deja] = await base
      .select({ id: conseils.id })
      .from(conseils)
      .where(eq(conseils.periodeId, periodeId))
      .limit(1);

    if (deja) return NextResponse.json({ id: deja.id, ouvert: false });

    const [ouvreur] = await base
      .select({ id: personnes.id })
      .from(personnes)
      .where(eq(personnes.email, garde.adresse))
      .limit(1);

    const id = crypto.randomUUID();

    await base.insert(conseils).values({
      id,
      periodeId,
      annee: periode.annee,
      trimestre: trimestre.rang,
      ouvertPar: ouvreur?.id ?? null
    });

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'conseil',
      objetId: id,
      detail: `« ${periode.libelle} » ouvert (T${trimestre.rang}, ${sesClasses.length} classe(s))`
    });

    return NextResponse.json({ id, ouvert: true, trimestre: trimestre.rang, annee });
  } catch (error) {
    logger.error('SIS : le conseil ne s’est pas ouvert', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
