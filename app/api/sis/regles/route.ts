/**
 * Les règles d'emploi du temps — **c'est par ici que le temps arrive**.
 *
 * Une règle dit ce qui se répète : une classe, une matière, un créneau, un
 * jour de la semaine, jusqu'à une date. Elle engendre les séances, et les
 * séances sont ce qui existe — ce que l'appel, l'agenda du téléphone et le
 * bulletin iront chercher.
 *
 * **Régénérer ne détruit pas l'histoire.** Une séance dont l'appel a été fait
 * a eu lieu : la supprimer effacerait des absences constatées. Une séance
 * détachée a été reprise à la main, et la reprendre serait défaire ce geste.
 * L'une et l'autre survivent à la régénération de leur règle — au prix d'une
 * grille qui peut, un temps, ne plus correspondre à sa règle. **L'histoire
 * l'emporte sur la cohérence** : une grille qu'on corrige se voit, une absence
 * effacée ne se voit pas.
 */
import { republierApres } from '@/lib/sis/republier-apres';
import { NextRequest, NextResponse } from 'next/server';
import { and, asc, eq, not } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { classes, cohortes, matieres, reglesSeance, seances } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { tracer } from '@/lib/sis/trace';
import { engendrerLesOccurrences, joursEcartes, RecurrenceIncomprise } from '@/lib/sis/recurrence';
import { NATURE_DU_TIPE } from '@/lib/sis/natures';
import { estProposee, motDeLaNature } from '@/lib/sis/natures-en-base';
import { logger } from '@/lib/logger';
import { cohortesParNomDe } from '@/lib/sis/groupes-de-serie';
import { apercu, recalculerLesClasses } from '@/lib/sis/temps-en-base';
import { aServi } from '@/lib/sis/seances-de-la-periode';
import { lIntervenant } from '@/lib/sis/intervenant';


export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'edt', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  const classeId = (request.nextUrl.searchParams.get('classe') ?? '').trim();

  try {
    const lignes = await baseSis()
      .select({
        id: reglesSeance.id,
        annee: reglesSeance.annee,
        classeId: reglesSeance.classeId,
        classe: classes.nom,
        // Le groupe de TP de la règle : sa cohorte, par son nom (0.14).
        groupeId: cohortes.nom,
        type: reglesSeance.type,
        matiereId: reglesSeance.matiereId,
        matiere: matieres.nom,
        salle: reglesSeance.salle,
        debutLe: reglesSeance.debutLe,
        heureDebut: reglesSeance.heureDebut,
        heureFin: reglesSeance.heureFin,
        rrule: reglesSeance.rrule,
        exdates: reglesSeance.exdates,
        periodesSpeciales: reglesSeance.periodesSpeciales,
        intervenantId: reglesSeance.intervenantId
      })
      .from(reglesSeance)
      .leftJoin(classes, eq(classes.id, reglesSeance.classeId))
      .leftJoin(matieres, eq(matieres.id, reglesSeance.matiereId))
      .leftJoin(cohortes, eq(cohortes.id, reglesSeance.cohorteId))
      .where(classeId ? eq(reglesSeance.classeId, classeId) : undefined)
      .orderBy(asc(reglesSeance.debutLe), asc(reglesSeance.heureDebut));

    return NextResponse.json({ regles: lignes, peutEcrire: verdict.garde.ecrit('edt') });
  } catch (error) {
    logger.error('SIS : les règles n’ont pas pu se lire', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}

interface Corps {
  annee?: unknown;
  classeId?: unknown;
  groupeId?: unknown;
  type?: unknown;
  matiereId?: unknown;
  salle?: unknown;
  intervenantId?: unknown;
  debutLe?: unknown;
  heureDebut?: unknown;
  heureFin?: unknown;
  rrule?: unknown;
  exdates?: unknown;
  /** Elle pose aussi pendant les périodes spéciales (0.03.2). */
  periodesSpeciales?: unknown;
}

const texte = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

export async function POST(request: NextRequest) {
  const verdict = await exigerEcran(request, 'edt', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const c = (await request.json().catch(() => ({}))) as Corps;

  const annee = texte(c.annee);
  const classeId = texte(c.classeId);
  const type = texte(c.type);
  // **Le TIPE n'a pas de matière** (0.90) : tous ses encadrants y sont.
  const tipe = type === NATURE_DU_TIPE;
  const matiereId = tipe ? null : texte(c.matiereId);
  const debutLe = texte(c.debutLe);
  const heureDebut = texte(c.heureDebut);
  const heureFin = texte(c.heureFin);
  const rrule = texte(c.rrule);
  const groupeId = texte(c.groupeId) || null;

  const manquants = [
    !annee && 'annee',
    !classeId && 'classeId',
    !tipe && !matiereId && 'matiereId',
    !debutLe && 'debutLe',
    !heureDebut && 'heureDebut',
    !heureFin && 'heureFin',
    !rrule && 'rrule'
  ].filter(Boolean);

  if (manquants.length > 0) {
    return NextResponse.json({ error: 'champs_manquants', champs: manquants }, { status: 400 });
  }
  if (heureFin <= heureDebut) {
    return NextResponse.json({ error: 'heures_inversees', champs: ['heureFin'] }, { status: 400 });
  }

  try {
    const base = baseSis();
    // Un *Type* que la direction propose (0.03.10).
    if (!(await estProposee(base, type, 'regle'))) return NextResponse.json({ error: 'type_inconnu', champs: ['type'] }, { status: 400 });

    const [classe] = await base.select({ id: classes.id, nom: classes.nom }).from(classes).where(eq(classes.id, classeId)).limit(1);
    if (!classe) return NextResponse.json({ error: 'classe_inconnue', champs: ['classeId'] }, { status: 400 });

    const [matiere] = matiereId
      ? await base.select({ id: matieres.id, nom: matieres.nom }).from(matieres).where(eq(matieres.id, matiereId)).limit(1)
      : [{ id: null, nom: motDeLaNature(NATURE_DU_TIPE) }];
    if (!matiere) return NextResponse.json({ error: 'matiere_inconnue', champs: ['matiereId'] }, { status: 400 });

    let occurrences;

    try {
      occurrences = engendrerLesOccurrences({
        debutLe,
        heureDebut,
        heureFin,
        rrule,
        exdates: texte(c.exdates) || null
      });
    } catch (error) {
      // **Un refus qui nomme la règle vaut mieux qu'une expansion
      // silencieusement fausse**, qui se découvrirait à la première feuille
      // d'appel vide.
      if (error instanceof RecurrenceIncomprise) {
        return NextResponse.json({ error: 'recurrence_incomprise', champs: ['rrule'] }, { status: 400 });
      }
      throw error;
    }

    if (occurrences.length === 0) {
      return NextResponse.json({ error: 'serie_vide', champs: ['rrule'] }, { status: 400 });
    }

    // **Le groupe est une cohorte de la série TP de la classe** (0.14) : un
    // nom qu'elle ne porte pas se refuse.
    const cohorteId = groupeId ? ((await cohortesParNomDe(base, 'tp', classeId, annee)).get(groupeId) ?? null) : null;
    if (groupeId && !cohorteId) {
      return NextResponse.json({ error: 'groupe_inconnu', champs: ['groupeId'] }, { status: 400 });
    }

    const id = crypto.randomUUID();
    const salle = texte(c.salle) || null;
    // Une préparation peut nommer qui la tient (0.03.6).
    const intervenant = await lIntervenant(base, c.intervenantId, type);
    if (!intervenant.ok) return NextResponse.json({ error: 'intervenant_inconnu', champs: ['intervenantId'] }, { status: 400 });

    const periodesSpeciales = c.periodesSpeciales === true;
    // **Un seul calcul** (0.03.2) : la règle s'écrit, l'emploi du temps de la
    // classe se recalcule — périodes spéciales et créneaux remplacés compris.
    const poser = async (tx: Parameters<Parameters<typeof base.transaction>[0]>[0]) => {
      await tx.insert(reglesSeance).values({
        id,
        annee,
        classeId,
        cohorteId,
        type,
        matiereId,
        salle,
        debutLe,
        heureDebut,
        heureFin,
        rrule,
        exdates: texte(c.exdates) || null,
        periodesSpeciales,
        intervenantId: intervenant.id
      });
      return [classeId];
    };

    if (request.nextUrl.searchParams.get('apercu') === '1') return NextResponse.json({ apercu: await apercu(base, poser, { regleIds: [id] }) });

    const bilan = await base.transaction(async (tx) => recalculerLesClasses(tx, await poser(tx), { regleIds: [id] }));
    await republierApres(request, bilan);
    const posees = bilan.classes.reduce((n, x) => n + x.posees, 0);

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'regle',
      objetId: id,
      detail: `${classe.nom} ${matiere.nom} ${heureDebut}–${heureFin} → ${posees} séance(s)`
    });

    return NextResponse.json({ id, seances: posees, bilan }, { status: 201 });
  } catch (error) {
    logger.error('SIS : la règle n’a pas pu s’écrire', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}

/**
 * Supprime une règle et **ce qu'elle a engendré qui n'a pas encore servi**.
 * Les séances dont l'appel a été fait, et celles qu'on a détachées, restent.
 */
export async function DELETE(request: NextRequest) {
  const verdict = await exigerEcran(request, 'edt', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const id = (request.nextUrl.searchParams.get('id') ?? '').trim();

  if (!id) return NextResponse.json({ error: 'id_manquant', champs: ['id'] }, { status: 400 });

  try {
    const base = baseSis();
    const [regle] = await base.select().from(reglesSeance).where(eq(reglesSeance.id, id)).limit(1);

    if (!regle) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    /**
     * **Retirer pour une période seulement** (0.03.2, 24 oct.) : la règle
     * garde le reste de l'année ; ses jours de la période s'écartent, et le
     * calcul retire leurs séances — sauf ce qui a servi.
     */
    const du = request.nextUrl.searchParams.get('du') ?? '';
    const au = request.nextUrl.searchParams.get('au') ?? '';
    if (du || au) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(du) || !/^\d{4}-\d{2}-\d{2}$/.test(au) || au < du) {
        return NextResponse.json({ error: 'periode_invalide', champs: ['periode'] }, { status: 400 });
      }
      const ecarter = async (tx: Parameters<Parameters<typeof base.transaction>[0]>[0]) => {
        const ecartes = joursEcartes(regle.exdates);
        for (const o of engendrerLesOccurrences(regle)) if (o.debut.slice(0, 10) >= du && o.debut.slice(0, 10) <= au) ecartes.add(o.debut.slice(0, 10));
        await tx.update(reglesSeance).set({ exdates: [...ecartes].sort().join(',') || null }).where(eq(reglesSeance.id, id));
        return [regle.classeId];
      };
      if (request.nextUrl.searchParams.get('apercu') === '1') return NextResponse.json({ apercu: await apercu(base, ecarter, { regleIds: [id], du, au }) });
      const bilan = await base.transaction(async (tx) => recalculerLesClasses(tx, await ecarter(tx), { regleIds: [id], du, au }));
      await republierApres(request, bilan);
      const retirees = bilan.classes.reduce((n, x) => n + x.retirees, 0);
      await tracer({
        sujet: garde.adresse,
        role: garde.session.roles[0] ?? 'inconnu',
        genre: 'ecriture',
        objet: 'regle',
        objetId: id,
        detail: `règle retirée du ${du} au ${au} : ${retirees} séance(s)`
      });
      return NextResponse.json({ retirees, bilan });
    }

    let gardees = 0;

    // Retirer toute la règle passe aussi par l'aperçu (0.03.2) : le 24 oct., ce
    // geste a effacé une année de lundis sans prévenir.
    const retirerTout = async (tx: Parameters<Parameters<typeof base.transaction>[0]>[0]) => {
      const survivantes = await tx
        .select({ id: seances.id })
        .from(seances)
        .where(and(eq(seances.regleId, id), aServi));

      gardees = survivantes.length;

      // Ce qui n'a pas servi s'en va ; ce qui porte une trace se détache de sa
      // règle et lui survit.
      await tx.delete(seances).where(and(eq(seances.regleId, id), not(aServi)));
      await tx.update(seances).set({ regleId: null, detachee: true }).where(eq(seances.regleId, id));
      await tx.delete(reglesSeance).where(eq(reglesSeance.id, id));
      return [regle.classeId];
    };

    if (request.nextUrl.searchParams.get('apercu') === '1') {
      const avant = (await base.select({ id: seances.id }).from(seances).where(and(eq(seances.regleId, id), not(aServi)))).length;
      const servies = (await base.select({ id: seances.id }).from(seances).where(and(eq(seances.regleId, id), aServi))).length;
      const b = await apercu(base, retirerTout, { regleIds: [id] });
      // Le calcul ne voit plus la règle : ses séances retirées, et celles qu'elle garde parce qu'elles ont servi, se comptent ici.
      return NextResponse.json({
        apercu: { ...b, classes: b.classes.map((c) => (c.classeId === regle.classeId ? { ...c, retirees: c.retirees + avant, preservees: (c.preservees ?? 0) + servies } : c)) }
      });
    }

    const calcul = await base.transaction(async (tx) => recalculerLesClasses(tx, await retirerTout(tx), { regleIds: [id] }));
    await republierApres(request, calcul);

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'regle',
      objetId: id,
      detail: gardees === 0 ? 'règle retirée' : `règle retirée, ${gardees} séance(s) conservée(s)`
    });

    return NextResponse.json({ conservees: gardees });
  } catch (error) {
    logger.error('SIS : la règle n’a pas pu se retirer', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
