/**
 * **Corriger une règle en un seul geste.**
 *
 * La première version corrigeait en deux temps — retirer, puis reposer — et
 * c'était un piège : quand la pose est refusée (un créneau impossible, une
 * récurrence incomprise), le retrait a déjà eu lieu et **la règle est perdue**.
 * Sadik l'a rencontré en éprouvant justement les refus.
 *
 * Ici tout tient dans une transaction : on vérifie d'abord, on écrit ensuite,
 * et un refus laisse la règle exactement où elle était. **Un refus ne doit
 * jamais coûter quelque chose.**
 *
 * Les séances se refont, sauf celles qui ont servi — appel fait, ou reprise à
 * la main. L'histoire l'emporte sur la cohérence : une grille qu'on corrige se
 * voit, une absence effacée ne se voit pas.
 */
import { republierApres } from '@/lib/sis/republier-apres';
import { NextRequest, NextResponse } from 'next/server';
import { and, eq, isNull } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { classes, cohortes, matieres, reglesSeance, seances } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { tracer } from '@/lib/sis/trace';
import { engendrerLesOccurrences, lireLaRecurrence, RecurrenceIncomprise } from '@/lib/sis/recurrence';
import { reamenagerLaRegle } from '@/lib/sis/reamenagement-en-base';
import { apercu, recalculerLesClasses } from '@/lib/sis/temps-en-base';
import { NATURE_DU_TIPE } from '@/lib/sis/natures';
import { estProposee, motDeLaNature } from '@/lib/sis/natures-en-base';
import { logger } from '@/lib/logger';
import { cohortesParNomDe } from '@/lib/sis/groupes-de-serie';
import { lIntervenant } from '@/lib/sis/intervenant';

const texte = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

export async function PATCH(request: NextRequest, contexte: { params: Promise<{ id: string }> }) {
  const verdict = await exigerEcran(request, 'edt', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const { id } = await contexte.params;
  const c = (await request.json().catch(() => ({}))) as Record<string, unknown>;

  try {
    const base = baseSis();
    const [avant] = await base.select().from(reglesSeance).where(eq(reglesSeance.id, id)).limit(1);

    // 404 et non 403 : le refus ne renseigne pas sur l'existence.
    if (!avant) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    const jourDe = (v: unknown) =>
      v instanceof Date ? v.toISOString().slice(0, 10) : typeof v === 'string' ? v.slice(0, 10) : '';

    const classeId = texte(c.classeId) || avant.classeId;
    const type = texte(c.type) || avant.type;
    // Le TIPE n'a pas de matière (0.90) ; une règle qui le quitte en reprend une.
    const matiereId = type === NATURE_DU_TIPE ? null : texte(c.matiereId) || avant.matiereId;
    // Le groupe de TP est une cohorte ; l'API le nomme (0.14).
    const [nomAvant] = avant.cohorteId
      ? await base.select({ nom: cohortes.nom }).from(cohortes).where(eq(cohortes.id, avant.cohorteId)).limit(1)
      : [];
    const groupeId = c.groupeId === undefined ? (nomAvant?.nom ?? null) : texte(c.groupeId) || null;
    const salle = c.salle === undefined ? avant.salle : texte(c.salle) || null;
    const debutLe = texte(c.debutLe) || jourDe(avant.debutLe);
    const heureDebut = texte(c.heureDebut) || avant.heureDebut;
    const heureFin = texte(c.heureFin) || avant.heureFin;
    const rrule = texte(c.rrule) || avant.rrule;
    const exdates = c.exdates === undefined ? avant.exdates : texte(c.exdates) || null;
    // Une préparation peut nommer qui la tient (0.03.6) ; une règle qui cesse d'en être une le perd.
    const intervenant = await lIntervenant(base, c.intervenantId, type, avant.intervenantId);
    if (!intervenant.ok) return NextResponse.json({ error: 'intervenant_inconnu', champs: ['intervenantId'] }, { status: 400 });

    // **Tout se vérifie avant la moindre écriture.** C'est ce qui fait qu'un
    // refus ne coûte rien.
    // Un *Type* que la direction propose (0.03.10) — ou celui qu'elle portait déjà, même retiré depuis.
    if (type !== avant.type && !(await estProposee(base, type, 'regle'))) return NextResponse.json({ error: 'type_inconnu', champs: ['type'] }, { status: 400 });
    const cohorteId = groupeId ? ((await cohortesParNomDe(base, 'tp', classeId, avant.annee)).get(groupeId) ?? null) : null;
    if (groupeId && !cohorteId) {
      return NextResponse.json({ error: 'groupe_inconnu', champs: ['groupeId'] }, { status: 400 });
    }
    if (heureFin <= heureDebut) {
      return NextResponse.json({ error: 'heures_inversees', champs: ['heureFin'] }, { status: 400 });
    }

    const [classe] = await base.select({ id: classes.id, nom: classes.nom }).from(classes).where(eq(classes.id, classeId)).limit(1);
    if (!classe) return NextResponse.json({ error: 'classe_inconnue', champs: ['classeId'] }, { status: 400 });

    const [matiere] =
      type === NATURE_DU_TIPE
        ? [{ id: null, nom: motDeLaNature(NATURE_DU_TIPE) }]
        : await base.select({ id: matieres.id, nom: matieres.nom }).from(matieres).where(eq(matieres.id, matiereId ?? '')).limit(1);
    if (!matiere) return NextResponse.json({ error: 'matiere_inconnue', champs: ['matiereId'] }, { status: 400 });

    // **Pour une période seulement** (24 oct.) : ses séances bougent et se
    // détachent ; la règle ne change que de ses dates écartées.
    const periode = c.periode as { du?: unknown; au?: unknown } | undefined;
    if (periode) {
      const du = texte(periode.du);
      const au = texte(periode.au);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(du) || !/^\d{4}-\d{2}-\d{2}$/.test(au) || au < du) {
        return NextResponse.json({ error: 'periode_invalide', champs: ['periode'] }, { status: 400 });
      }
      let jour;
      try {
        jour = lireLaRecurrence(rrule).jour;
      } catch {
        return NextResponse.json({ error: 'recurrence_incomprise', champs: ['rrule'] }, { status: 400 });
      }
      const reamenager = async (tx: Parameters<Parameters<typeof base.transaction>[0]>[0]) => {
        const p = await reamenagerLaRegle(tx as unknown as typeof base, avant, { du, au }, { jour, heureDebut, heureFin, salle, matiereId, type, cohorteId });
        return { plan: p, classes: [avant.classeId] };
      };
      if (request.nextUrl.searchParams.get('apercu') === '1') {
        return NextResponse.json({ apercu: await apercu(base, async (tx) => (await reamenager(tx)).classes, { regleIds: [id], du, au }) });
      }
      const { plan, classes: touchees } = await base.transaction(async (tx) => {
        const r = await reamenager(tx);
        await recalculerLesClasses(tx, r.classes, { regleIds: [id], du, au });
        return r;
      });
      await republierApres(request, touchees);
      await tracer({
        sujet: garde.adresse,
        role: garde.session.roles[0] ?? 'inconnu',
        genre: 'ecriture',
        objet: 'regle',
        objetId: id,
        detail: `${classe.nom} ${matiere.nom} du ${du} au ${au} : ${plan.deplacees.length} séance(s) réaménagée(s)` + (plan.gardees ? `, ${plan.gardees} conservée(s)` : '')
      });
      return NextResponse.json({ id, seances: plan.deplacees.length, conservees: plan.gardees });
    }

    let occurrences;

    try {
      occurrences = engendrerLesOccurrences({ debutLe, heureDebut, heureFin, rrule, exdates });
    } catch (error) {
      if (error instanceof RecurrenceIncomprise) {
        return NextResponse.json({ error: 'recurrence_incomprise', champs: ['rrule'] }, { status: 400 });
      }
      throw error;
    }

    if (occurrences.length === 0) {
      return NextResponse.json({ error: 'serie_vide', champs: ['rrule'] }, { status: 400 });
    }

    const periodesSpeciales = c.periodesSpeciales === undefined ? avant.periodesSpeciales : c.periodesSpeciales === true;
    // **Un seul calcul** (0.03.2) : la règle se corrige, l'emploi du temps de
    // sa classe se recalcule. Ce qui a servi reste, rattaché à sa règle.
    const corriger = async (tx: Parameters<Parameters<typeof base.transaction>[0]>[0]) => {
      await tx
        .update(reglesSeance)
        .set({ classeId, matiereId, type, cohorteId, salle, debutLe, heureDebut, heureFin, rrule, exdates, periodesSpeciales, intervenantId: intervenant.id })
        .where(eq(reglesSeance.id, id));
      // Changer de classe : ce qui n'a pas servi part de l'ancienne.
      if (classeId !== avant.classeId) {
        await tx.delete(seances).where(and(eq(seances.regleId, id), isNull(seances.appelLe), eq(seances.detachee, false), eq(seances.classeId, avant.classeId)));
        await tx.update(seances).set({ regleId: null, detachee: true }).where(and(eq(seances.regleId, id), eq(seances.classeId, avant.classeId)));
      }
      return [classeId, avant.classeId];
    };

    if (request.nextUrl.searchParams.get('apercu') === '1') return NextResponse.json({ apercu: await apercu(base, corriger, { regleIds: [id] }) });

    const bilan = await base.transaction(async (tx) => recalculerLesClasses(tx, await corriger(tx), { regleIds: [id] }));
    await republierApres(request, bilan);
    const gardees = bilan.classes.reduce((n, x) => n + x.gardees, 0);

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'regle',
      objetId: id,
      detail:
        `${classe.nom} ${matiere.nom} ${heureDebut}–${heureFin} → ${occurrences.length} séance(s)` +
        (gardees > 0 ? `, ${gardees} conservée(s)` : '')
    });

    return NextResponse.json({ id, seances: occurrences.length, conservees: gardees, bilan });
  } catch (error) {
    logger.error('SIS : la règle n’a pas pu se corriger', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
