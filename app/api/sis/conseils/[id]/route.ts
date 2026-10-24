/**
 * **Un conseil qu'on tient** (chantier 0.04, lot 7, règles 12, 14 et 16).
 *
 * `GET` rend **tous les bulletins d'un coup** : c'est la préparation de la
 * règle 16 — avancer d'un élève au suivant doit être instantané devant une
 * équipe. Et rien n'est figé : corriger une note et relire recalcule tout,
 * parce que rien de ce qui se calcule ne se stocke (règle 3).
 *
 * `PATCH` porte les trois gestes du conseil : charger ou corriger un
 * coefficient de l'en-tête, écrire une appréciation globale, poser une
 * décision de passage.
 *
 * **Ce qui est clos est clos entièrement** (règle 17) : la clôture ne
 * verrouille pas que les chiffres, elle ferme toute édition.
 */
import { NextRequest, NextResponse } from 'next/server';
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import {
  baremes,
  baremesLignes,
  classes,
  conseils,
  conseilsCoefficients,
  conseilsEleves,
  inscriptions,
  matieres,
  periodes,
  personnes
} from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { dansLaPortee, porteeDeLaPersonne, tientLeTemps } from '@/lib/sis/portee';
import { liensDeLEcran } from '@/lib/sis/liens';
import { bulletinsDuConseil, classesDuConseil, enTeteDuConseil } from '@/lib/sis/conseil-en-base';
import { filiereDuConseil } from '@/lib/sis/conseil';
import { examinerLAppreciation } from '@/lib/sis/appreciation';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { tracer } from '@/lib/sis/trace';
import { logger } from '@/lib/logger';

/** Le conseil, son événement, et les classes qu'il vise. */
async function leConseil(base: ReturnType<typeof baseSis>, id: string) {
  const [ligne] = await base
    .select({
      id: conseils.id,
      periodeId: conseils.periodeId,
      annee: conseils.annee,
      trimestre: conseils.trimestre,
      etat: conseils.etat,
      exception: conseils.exception,
      libelle: periodes.libelle,
      jour: periodes.debutLe
    })
    .from(conseils)
    .innerJoin(periodes, eq(periodes.id, conseils.periodeId))
    .where(eq(conseils.id, id))
    .limit(1);

  if (!ligne) return null;

  return { ...ligne, classes: await classesDuConseil(base, ligne.periodeId) };
}

export async function GET(request: NextRequest, contexte: { params: Promise<{ id: string }> }) {
  const verdict = await exigerEcran(request, 'conseils', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const { id } = await contexte.params;

  try {
    const base = baseSis();
    const configuration = await lireLaConfiguration(base);
    const maintenant = new Date();

    const conseil = await leConseil(base, id);
    // 404 et non 403 : le refus ne renseigne pas sur l'existence.
    if (!conseil) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    const portee = await porteeDeLaPersonne(base, garde.adresse, tientLeTemps(garde));

    if (!portee.toutes && !conseil.classes.some((c) => dansLaPortee(portee, c.id))) {
      return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    }

    const tableau = await liensDeLEcran(base, 'notes');
    const enTete = await enTeteDuConseil(base, id);
    const classeIds = conseil.classes.map((c) => c.id);

    const bulletins = await bulletinsDuConseil(base, {
      conseilId: id,
      annee: conseil.annee,
      trimestre: conseil.trimestre,
      classeIds,
      enTete,
      portee,
      tableau,
      fuseau: configuration.fuseau,
      delaiHeures: configuration.delaiJustificationHeures,
      maintenant
    });

    const filiere = filiereDuConseil(conseil.classes.map((c) => c.niveau));

    /**
     * **Les grilles qu'on peut charger** : celles de la filière des classes
     * visées, et rien d'autre (règle 15).
     */
    const grilles = filiere
      ? await base
          .select({
            id: baremes.id,
            libelle: baremes.libelle,
            ecole: baremes.ecole,
            aVerifier: baremes.aVerifier,
            parDefaut: baremes.parDefaut
          })
          .from(baremes)
          .where(eq(baremes.filiere, filiere))
          // Le barème par défaut de la filière en tête (0.04.5) : proposé, jamais chargé d'office.
          .orderBy(desc(baremes.parDefaut), asc(baremes.ecole), asc(baremes.libelle))
      : [];

    /** Où un élève peut aller, au troisième trimestre (règle 25). */
    const destinations =
      conseil.trimestre === 3
        ? await base
            .select({ id: classes.id, nom: classes.nom })
            .from(classes)
            .where(and(eq(classes.annee, conseil.annee)))
            .orderBy(asc(classes.nom))
        : [];

    return NextResponse.json({
      conseil: {
        id: conseil.id,
        libelle: conseil.libelle,
        jour: conseil.jour,
        annee: conseil.annee,
        trimestre: conseil.trimestre,
        etat: conseil.etat,
        exception: conseil.exception,
        classes: conseil.classes.map((c) => c.nom),
        filiere
      },
      enTete,
      bulletins,
      grilles,
      destinations,
      matieres: await base
        .select({ id: matieres.id, nom: matieres.nom })
        .from(matieres)
        .orderBy(asc(matieres.nom)),
      /** **Clos, plus rien ne s'édite** (règle 17) — chiffres compris. */
      peutTenir: garde.peut('conseils', 'tenir') && conseil.etat !== 'clos'
    });
  } catch (error) {
    if (error instanceof ConfigurationIncomplete) {
      return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    }

    logger.error('SIS : le conseil ne s’est pas lu', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}

const nombre = (v: unknown): string | null => {
  if (typeof v === 'number') return Number.isFinite(v) && v > 0 ? String(v) : null;
  if (typeof v !== 'string') return null;

  const propre = v.trim().replace(',', '.');
  return /^\d+(\.\d{1,2})?$/.test(propre) && Number(propre) > 0 ? propre : null;
};

export async function PATCH(request: NextRequest, contexte: { params: Promise<{ id: string }> }) {
  const verdict = await exigerEcran(request, 'conseils', 'tenir', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const { id } = await contexte.params;
  const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;

  try {
    const base = baseSis();

    const conseil = await leConseil(base, id);
    if (!conseil) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    /**
     * **Ce qui est clos est clos entièrement** (règle 17). La clôture ferme
     * coefficients, appréciation globale et décision de passage — pas
     * seulement les chiffres.
     */
    if (conseil.etat === 'clos') {
      return NextResponse.json({ error: 'conseil_clos' }, { status: 409 });
    }

    const [auteur] = await base
      .select({ id: personnes.id })
      .from(personnes)
      .where(eq(personnes.email, garde.adresse))
      .limit(1);

    // ----- charger une grille ------------------------------------------------
    if (typeof corps.baremeId === 'string' && corps.baremeId.trim()) {
      const baremeId = corps.baremeId.trim();
      const filiere = filiereDuConseil(conseil.classes.map((c) => c.niveau));

      const [grille] = await base
        .select({ id: baremes.id, libelle: baremes.libelle, filiere: baremes.filiere })
        .from(baremes)
        .where(eq(baremes.id, baremeId))
        .limit(1);

      if (!grille) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

      // **Celles de la filière des classes visées, et rien d'autre** (règle 15).
      if (!filiere || grille.filiere !== filiere) {
        return NextResponse.json({ error: 'grille_hors_filiere', filiere }, { status: 409 });
      }

      const lignes = await base
        .select({ matiereId: baremesLignes.matiereId, coefficient: baremesLignes.coefficient })
        .from(baremesLignes)
        .where(eq(baremesLignes.baremeId, baremeId));

      /**
       * **Le chargement recopie, il ne relie pas** (règle 12). Il remplace
       * l'en-tête en entier : charger une grille par-dessus une autre
       * laisserait des matières de la première que personne n'a voulues.
       */
      await base.transaction(async (tx) => {
        await tx.delete(conseilsCoefficients).where(eq(conseilsCoefficients.conseilId, id));

        if (lignes.length > 0) {
          await tx.insert(conseilsCoefficients).values(
            lignes.map((l) => ({
              id: crypto.randomUUID(),
              conseilId: id,
              matiereId: l.matiereId,
              coefficient: l.coefficient
            }))
          );
        }
      });

      await tracer({
        sujet: garde.adresse,
        role: garde.session.roles[0] ?? 'inconnu',
        genre: 'ecriture',
        objet: 'conseil',
        objetId: id,
        detail: `grille « ${grille.libelle} » chargée — ${lignes.length} matière(s)`
      });

      return NextResponse.json({ charge: lignes.length });
    }

    // ----- poser, corriger ou retirer un coefficient -------------------------
    if (typeof corps.matiereId === 'string' && corps.matiereId.trim()) {
      const matiereId = corps.matiereId.trim();

      const [connue] = await base
        .select({ id: matieres.id, nom: matieres.nom })
        .from(matieres)
        .where(eq(matieres.id, matiereId))
        .limit(1);

      if (!connue) {
        return NextResponse.json({ error: 'matiere_inconnue', champs: ['matiereId'] }, { status: 409 });
      }

      const ou = and(
        eq(conseilsCoefficients.conseilId, id),
        eq(conseilsCoefficients.matiereId, matiereId)
      );

      /**
       * **Retirer une matière de l'en-tête est une décision** (règle 14) :
       * elle sort alors du calcul, ni au numérateur ni au dénominateur. Ce
       * n'est pas un oubli, et c'est pour cela que le geste existe.
       */
      if (corps.coefficient === null || corps.coefficient === '') {
        await base.delete(conseilsCoefficients).where(ou);

        await tracer({
          sujet: garde.adresse,
          role: garde.session.roles[0] ?? 'inconnu',
          genre: 'ecriture',
          objet: 'conseil',
          objetId: id,
          detail: `${connue.nom} retirée de l’en-tête`
        });

        return NextResponse.json({ matiereId, coefficient: null });
      }

      const coefficient = nombre(corps.coefficient);

      if (coefficient === null) {
        return NextResponse.json(
          { error: 'coefficient_invalide', champs: ['coefficient'] },
          { status: 400 }
        );
      }

      await base
        .insert(conseilsCoefficients)
        .values({ id: crypto.randomUUID(), conseilId: id, matiereId, coefficient })
        .onConflictDoUpdate({
          target: [conseilsCoefficients.conseilId, conseilsCoefficients.matiereId],
          set: { coefficient }
        });

      return NextResponse.json({ matiereId, coefficient });
    }

    // ----- l'appréciation globale et la décision -----------------------------
    const personneId = typeof corps.personneId === 'string' ? corps.personneId.trim() : '';

    if (!personneId) {
      return NextResponse.json({ error: 'sans_objet' }, { status: 400 });
    }

    const classeIds = conseil.classes.map((c) => c.id);

    const [inscrit] = await base
      .select({ classeId: conseilsEleves.id })
      .from(conseilsEleves)
      .where(and(eq(conseilsEleves.conseilId, id), eq(conseilsEleves.personneId, personneId)))
      .limit(1);

    /** L'élève doit être dans une classe du conseil — sinon il n'y délibère pas. */
    if (!inscrit) {
      const [dansUneClasse] = await base
        .select({ id: inscriptions.id })
        .from(inscriptions)
        .where(
          and(
            eq(inscriptions.personneId, personneId),
            eq(inscriptions.annee, conseil.annee),
            inArray(inscriptions.classeId, classeIds)
          )
        )
        .limit(1);

      if (!dansUneClasse) return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    }

    const misAJour: Record<string, unknown> = {};

    if (corps.appreciation !== undefined) {
      const examen = examinerLAppreciation(corps.appreciation);

      if (!examen.ok) {
        return NextResponse.json(
          { error: examen.refus, longueur: examen.longueur, champs: ['appreciation'] },
          { status: 400 }
        );
      }

      misAJour.appreciation = examen.action === 'poser' ? examen.texte : null;
    }

    if (corps.decision !== undefined) {
      const decision = typeof corps.decision === 'string' ? corps.decision.trim() : '';

      /**
       * **Au troisième trimestre seulement** (règle 25). Une décision de
       * passage posée en novembre n'aurait aucune valeur, et l'accepter
       * ferait croire qu'elle en a une.
       */
      if (decision && conseil.trimestre !== 3) {
        return NextResponse.json({ error: 'decision_hors_troisieme_trimestre' }, { status: 409 });
      }

      if (decision && !['passe', 'redouble', 'reoriente'].includes(decision)) {
        return NextResponse.json({ error: 'decision_inconnue', champs: ['decision'] }, { status: 400 });
      }

      misAJour.decision = decision || null;
      // Une destination n'a de sens que sur un passage : redoubler, c'est rester.
      misAJour.classeDestinationId =
        decision === 'passe' && typeof corps.classeDestinationId === 'string' && corps.classeDestinationId.trim()
          ? corps.classeDestinationId.trim()
          : null;
      misAJour.decidePar = auteur?.id ?? null;
      misAJour.decideLe = new Date();
    }

    if (Object.keys(misAJour).length === 0) {
      return NextResponse.json({ error: 'sans_objet' }, { status: 400 });
    }

    await base
      .insert(conseilsEleves)
      .values({ id: crypto.randomUUID(), conseilId: id, personneId, ...misAJour })
      .onConflictDoUpdate({
        target: [conseilsEleves.conseilId, conseilsEleves.personneId],
        set: misAJour
      });

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'conseil',
      objetId: id,
      // **Jamais le texte** : le journal n'est pas la copie de l'appréciation.
      detail: `${personneId} — ${Object.keys(misAJour).join(', ')}`
    });

    return NextResponse.json({ pose: true });
  } catch (error) {
    logger.error('SIS : le conseil ne s’est pas modifié', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
