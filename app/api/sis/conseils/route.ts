/**
 * **Les conseils de classe** (chantier 0.04, lot 7, règles 15 à 17 ;
 * réécrits en 0.04.13).
 *
 * **Un conseil existe de lui-même, par trimestre et par niveau** (Sadik,
 * 26 nov. 2026) : T1 MP couvre MP*, MP1 et MP2. L'Agenda n'y est pour rien.
 * Il s'écrit en base à son ouverture.
 *
 * `GET` liste les conseils de l'année — un par trimestre et par niveau —,
 * avec leur état et leur décompte. `POST { trimestre, niveau }` en ouvre un.
 */
import { porteeSurLesNotes } from '@/lib/sis/portee-des-notes';
import { NextRequest, NextResponse } from 'next/server';
import { and, asc, eq, inArray, isNotNull } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { baremes, classes, conseils, conseilsValidations, personnes, trimestres } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { dansLaPortee, tientLeTemps } from '@/lib/sis/portee';
import { appliquerLaGrille, chargesDuConseil, classesDuConseil, enTeteDuConseil, libelleDuConseil } from '@/lib/sis/conseil-en-base';
import { filiereDuConseil } from '@/lib/sis/conseil';
import { decompter } from '@/lib/sis/cloture';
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
    // Les classes où il intervient, colles comprises (27 nov.).
    const portee = await porteeSurLesNotes(base, garde.adresse, tientLeTemps(garde));

    const bornes = await base
      .select({ id: trimestres.id, rang: trimestres.rang, debut: trimestres.debut, fin: trimestres.fin })
      .from(trimestres)
      .where(eq(trimestres.annee, annee))
      .orderBy(asc(trimestres.rang));

    /** Les niveaux de l'année, et leurs classes : un conseil par trimestre et par niveau. */
    const lesClasses = await base
      .select({ id: classes.id, nom: classes.nom, niveau: classes.niveau })
      .from(classes)
      .where(eq(classes.annee, annee))
      .orderBy(asc(classes.niveau), asc(classes.nom));
    const niveaux = [...new Set(lesClasses.map((c) => c.niveau))];
    const ouvertsEnBase = await base
      .select({
        conseilId: conseils.id,
        trimestre: conseils.trimestre,
        niveau: conseils.niveau,
        etat: conseils.etat,
        exception: conseils.exception,
        closLe: conseils.closLe
      })
      .from(conseils)
      .where(and(eq(conseils.annee, annee), isNotNull(conseils.niveau)));
    const evenements = bornes.flatMap((t) =>
      niveaux.map((niveau) => {
        const c = ouvertsEnBase.find((x) => x.trimestre === t.rang && x.niveau === niveau);
        return { trimestre: t.rang, niveau, conseilId: c?.conseilId ?? null, etat: c?.etat ?? null, exception: c?.exception ?? false, closLe: c?.closLe ?? null };
      })
    );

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
      const sesClasses = lesClasses.filter((c) => c.niveau === e.niveau);

      /**
       * **Hors portée, on ne montre pas.** Un conseil dont aucune classe ne
       * regarde la personne n'a pas à figurer dans sa liste.
       */
      if (!portee.toutes && !sesClasses.some((c) => dansLaPortee(portee, c.id))) continue;

      const enTete = e.conseilId ? await enTeteDuConseil(base, e.conseilId) : [];

      lignes.push({
        /** Ce qui le désigne avant qu'il soit ouvert. */
        cle: `${e.trimestre}:${e.niveau}`,
        niveau: e.niveau,
        libelle: libelleDuConseil(e.trimestre, e.niveau),
        classes: sesClasses.map((c) => c.nom),
        classeIds: sesClasses.map((c) => c.id),
        /** C'est elle qui dit quelles grilles s'offrent au chargement (règle 15). */
        filiere: filiereDuConseil(sesClasses.map((c) => c.niveau)),
        trimestre: e.trimestre,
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
 * **POST — ouvrir un conseil** `{ trimestre, niveau }` (0.04.13). Le trimestre
 * est celui de l'année, le niveau celui de ses classes ; ouvrir un conseil
 * déjà ouvert rend le sien.
 */
export async function POST(request: NextRequest) {
  const verdict = await exigerEcran(request, 'conseils', 'tenir', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const rang = typeof corps.trimestre === 'number' ? corps.trimestre : Number(corps.trimestre);
  const niveau = typeof corps.niveau === 'string' ? corps.niveau.trim() : '';

  try {
    const base = baseSis();
    const configuration = await lireLaConfiguration(base);
    const annee = anneeScolaire(jourDuCentre(new Date(), configuration.fuseau));

    const [trimestre] = await base
      .select({ rang: trimestres.rang })
      .from(trimestres)
      .where(and(eq(trimestres.annee, annee), eq(trimestres.rang, rang)))
      .limit(1);
    if (!trimestre) return NextResponse.json({ error: 'trimestre_inconnu', champs: ['trimestre'] }, { status: 400 });

    const sesClasses = await classesDuConseil(base, { periodeId: null, annee, niveau });
    // **Sans classe, personne à délibérer.** Le périmètre du rang serait vide.
    if (!niveau || sesClasses.length === 0) return NextResponse.json({ error: 'sans_classe', champs: ['niveau'] }, { status: 409 });

    const [deja] = await base
      .select({ id: conseils.id })
      .from(conseils)
      .where(and(eq(conseils.annee, annee), eq(conseils.trimestre, trimestre.rang), eq(conseils.niveau, niveau)))
      .limit(1);

    if (deja) return NextResponse.json({ id: deja.id, ouvert: false });

    const [ouvreur] = await base
      .select({ id: personnes.id })
      .from(personnes)
      .where(eq(personnes.email, garde.adresse))
      .limit(1);

    const id = crypto.randomUUID();

    await base
      .insert(conseils)
      .values({ id, annee, trimestre: trimestre.rang, niveau, ouvertPar: ouvreur?.id ?? null })
      .onConflictDoNothing();
    // Deux ouvertures croisées : la seconde rend le conseil de la première.
    const [ouvert] = await base
      .select({ id: conseils.id })
      .from(conseils)
      .where(and(eq(conseils.annee, annee), eq(conseils.trimestre, trimestre.rang), eq(conseils.niveau, niveau)))
      .limit(1);
    if (ouvert && ouvert.id !== id) return NextResponse.json({ id: ouvert.id, ouvert: false });

    // **La grille par défaut de la filière** s'applique à l'ouverture (0.04.13) : le sélecteur en change.
    const filiere = filiereDuConseil(sesClasses.map((c) => c.niveau));
    const [parDefaut] = filiere
      ? await base.select({ id: baremes.id }).from(baremes).where(and(eq(baremes.filiere, filiere), eq(baremes.parDefaut, true))).limit(1)
      : [];
    if (parDefaut) await appliquerLaGrille(base, id, parDefaut.id);

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'conseil',
      objetId: id,
      detail: `« ${libelleDuConseil(trimestre.rang, niveau)} » ouvert (${sesClasses.length} classe(s))`
    });

    return NextResponse.json({ id, ouvert: true, trimestre: trimestre.rang, annee });
  } catch (error) {
    logger.error('SIS : le conseil ne s’est pas ouvert', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
