/**
 * Une période — sa correction, son retrait, et **son intégration**.
 *
 * **Et, depuis 0.04, ce que le devoir y ajoute.** Un événement de nature
 * `devoir` porte une entrée dans l'écran Devoirs (règle 6) ; dès qu'elle porte
 * des notes, l'agenda perd le droit de la défaire (règle 10). Les trois gestes
 * de ce fichier — corriger, intégrer, retirer — passent donc par la matrice
 * avant d'écrire.
 *
 * L'intégration est le cœur de l'agenda : elle fait descendre la période dans
 * les emplois du temps sous forme de séances, une par jour et par classe. Le
 * chemin inverse les retire.
 *
 * **C'est un acte, pas un effet de bord.** On ne publie pas en enregistrant un
 * formulaire, parce que publier fait sonner deux cents téléphones. Et
 * **modifier une période intégrée la ramène à planifiée** : changer les
 * classes d'un concours blanc déjà descendu laisserait sinon des séances dans
 * une classe qu'on vient d'en retirer.
 */
import { republierApres } from '@/lib/sis/republier-apres';
import { NextRequest, NextResponse } from 'next/server';
import { eq, inArray, sql } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { classes, collesRattrapages, periodes, periodesClasses, seances } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { examinerLeChangement, type Avertissement, type Refus } from '@/lib/sis/devoir';
import {
  accorderLaNature,
  classesDeLaPeriode,
  devoirDeLaPeriode,
  matiereConnue,
  notesParClasse,
  retirerLeDevoir
} from '@/lib/sis/devoir-en-base';
import { tracer } from '@/lib/sis/trace';
import { comportementsEnBase, estProposee } from '@/lib/sis/natures-en-base';
import { accorderLActivite, activiteDeLEvenement, lireLActivite, NATURE_DE_L_ACTIVITE } from '@/lib/sis/activite-agenda';
import { descendEnSeances, NATURE_DU_RATTRAPAGE, NATURE_DU_TIPE, NATURES_HORS_DE_L_AGENDA, sorteDEcheance } from '@/lib/sis/natures';
import { lireLaFaceColle } from '@/lib/sis/rattrapage';
import { accorderLaFaceColle, fauteDeLaFace } from '@/lib/sis/rattrapage-en-base';
import { aServi, poserLesSeances, retirerLesSeances } from '@/lib/sis/seances-de-la-periode';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { pousserLaClasse } from '@/lib/sis/calendrier-de-la-classe';
import { apercu, classesDeLaPeriode as classesDuCalcul, recalculerLesClasses } from '@/lib/sis/temps-en-base';
import { logger } from '@/lib/logger';

const texte = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/**
 * Le nom d'une classe, par son identifiant.
 *
 * **Un refus qui désigne « c1 » ne se discute pas** : celui qui le lit cherche
 * laquelle. Le chiffre disait déjà combien ; le nom dit laquelle.
 */
async function nomsDesClasses(base: ReturnType<typeof baseSis>, ids: string[]) {
  if (ids.length === 0) return new Map<string, string>();

  const lignes = await base
    .select({ id: classes.id, nom: classes.nom })
    .from(classes)
    .where(inArray(classes.id, ids));

  return new Map(lignes.map((c) => [c.id, c.nom]));
}

async function nommerLeRefus(base: ReturnType<typeof baseSis>, refus: Refus) {
  const noms = await nomsDesClasses(base, refus.classeId ? [refus.classeId] : []);

  return {
    error: refus.code,
    ...(refus.notes !== undefined ? { notes: refus.notes } : {}),
    ...(refus.classeId ? { classe: noms.get(refus.classeId) ?? refus.classeId } : {})
  };
}

async function nommerLesAvertissements(base: ReturnType<typeof baseSis>, avis: Avertissement[]) {
  const noms = await nomsDesClasses(base, avis.flatMap((a) => a.classes));

  return avis.map((a) => ({ code: a.code, classes: a.classes.map((c) => noms.get(c) ?? c) }));
}

async function laPeriode(id: string) {
  const [p] = await baseSis().select().from(periodes).where(eq(periodes.id, id)).limit(1);
  return p;
}

export async function PATCH(request: NextRequest, contexte: { params: Promise<{ id: string }> }) {
  const verdict = await exigerEcran(request, 'agenda', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const { id } = await contexte.params;
  const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;

  try {
    const avant = await laPeriode(id);
    if (!avant) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    const libelle = texte(corps.libelle) || avant.libelle;
    const type = texte(corps.type) || avant.type;
    const debutLe = texte(corps.debutLe) || avant.debutLe;
    const finLe = texte(corps.finLe) || avant.finLe;
    const heureDebut = texte(corps.heureDebut) || avant.heureDebut;
    const heureFin = texte(corps.heureFin) || avant.heureFin;
    // Une matière se retire en envoyant la chaîne vide ; l'absence du champ
    // garde celle qui est posée.
    const matiereId = type === NATURE_DU_TIPE ? null : corps.matiereId === undefined ? avant.matiereId : texte(corps.matiereId) || null;
    // « Ne pas remplacer » (0.03.2) : la case garde ce qu'elle dit, ou ce qui était.
    const remplace = corps.remplace === undefined ? avant.remplace : corps.remplace !== false;
    // La sorte d'une échéance TIPE ; vide pour toute autre nature (0.90).
    const sorte = type !== NATURE_DU_TIPE ? null : sorteDEcheance(corps.sorte === undefined ? avant.sorte : corps.sorte);
    const description =
      type !== NATURE_DU_TIPE ? null : typeof corps.description === 'string' ? corps.description.trim().slice(0, 4000) || null : avant.description;

    // Une activité du LMS (0.20.10) : la sienne, ou celle qu'on lui donne ; ses classes sont celles des membres.
    const activite =
      type === NATURE_DE_L_ACTIVITE
        ? await lireLActivite(baseSis(), { cohorteId: corps.cohorteId ?? (await activiteDeLEvenement(baseSis(), id)), annee: avant.annee, debutLe, finLe })
        : null;
    if (activite && !activite.ok) return NextResponse.json({ error: activite.error, champs: activite.champs }, { status: 400 });
    // Une *Nature* que la direction propose (0.03.10) — ou celle qu'elle portait déjà.
    if (!activite && type !== avant.type && !(await estProposee(baseSis(), type, 'periode'))) return NextResponse.json({ error: 'type_inconnu', champs: ['type'] }, { status: 400 });
    if (finLe < debutLe) return NextResponse.json({ error: 'dates_inversees', champs: ['finLe'] }, { status: 400 });
    // La salle de ses séances (0.03.10) : dite, ou celle d'avant ; vide pour ce qui n'en pose pas.
    const salle =
      type === NATURE_DU_RATTRAPAGE || !descendEnSeances(type, await comportementsEnBase(baseSis()))
        ? null
        : corps.salle === undefined
          ? avant.salle
          : texte(corps.salle).slice(0, 60) || null;
    if (type === 'devoir' && !matiereId) return NextResponse.json({ error: 'matiere_requise', champs: ['matiereId'] }, { status: 400 });

    const base = baseSis();

    if (matiereId && !(await matiereConnue(base, matiereId))) {
      return NextResponse.json({ error: 'matiere_inconnue', champs: ['matiereId'] }, { status: 400 });
    }

    const connues = new Set((await base.select({ id: classes.id }).from(classes)).map((c) => c.id));
    const voulues = activite?.ok
      ? activite.classeIds
      : Array.isArray(corps.classeIds)
        ? corps.classeIds.filter((c): c is string => typeof c === 'string' && connues.has(c))
        : null;

    /**
     * **Ce qui est noté ne se déprogramme plus** (règle 10). On demande à la
     * matrice avant d'écrire quoi que ce soit : refuser après coup obligerait
     * à défaire, et défaire une transaction à la main est le meilleur moyen de
     * n'en défaire que la moitié.
     */
    const devoirAvant = await devoirDeLaPeriode(base, id);
    const classesAvant = await classesDeLaPeriode(base, id);
    const compte = devoirAvant ? await notesParClasse(base, devoirAvant.id) : {};

    const jugement = examinerLeChangement(
      {
        natureAvant: avant.type,
        natureApres: type,
        classesAvant,
        classesApres: voulues ?? classesAvant,
        jourAvant: avant.debutLe,
        jourApres: debutLe
      },
      compte
    );

    if (!jugement.ok) {
      return NextResponse.json(await nommerLeRefus(base, jugement.refus!), { status: 409 });
    }

    // Le rattrapage de colle : sa face se relit à chaque correction.
    const lecture = lireLaFaceColle(corps);
    if (!lecture.ok) return NextResponse.json({ error: lecture.error, champs: lecture.champs }, { status: 400 });
    const face = type === NATURE_DU_RATTRAPAGE ? lecture.face : null;
    const faute = face ? await fauteDeLaFace(base, face, voulues ?? classesAvant, avant.annee) : null;
    if (faute) {
      return NextResponse.json(
        { error: faute === 'groupes' ? 'groupe_colle_inconnu' : faute === 'eleves' ? 'eleve_hors_classe' : 'colleur_inconnu', champs: [faute] },
        { status: 400 }
      );
    }

    const geste = async (tx: Parameters<Parameters<typeof base.transaction>[0]>[0]) => {
      // **Modifier une période intégrée la ramène à planifiée.** Ses séances
      // s'en vont avec elle : les garder décrirait un état que la période ne
      // dit plus.
      // Un rattrapage publié a posé ses séances : le dépublier les retire.
      if (avant.etat === 'integree' || avant.type === NATURE_DU_RATTRAPAGE) await retirerLesSeances(tx, id);

      await tx
        .update(periodes)
        .set({
          libelle,
          type,
          debutLe,
          finLe,
          heureDebut,
          heureFin,
          matiereId,
          sorte,
          description,
          salle,
          remplace,
          etat: 'planifiee',
          integreeLe: null,
          // Corrigée, une épreuve d'activité se republie (0.20.10).
          publieeLe: null
        })
        .where(eq(periodes.id, id));

      if (voulues) {
        await tx.delete(periodesClasses).where(eq(periodesClasses.periodeId, id));
        if (voulues.length > 0) {
          await tx.insert(periodesClasses).values(voulues.map((classeId) => ({ periodeId: id, classeId })));
        }
      }

      // **La correction ne publie pas** — cela se fait depuis la carte, par
      // intention (règle 6). Elle ne laisse pas non plus l'entrée parler d'un
      // atelier : si la nature change, l'entrée s'en va.
      await accorderLaNature(tx, { periodeId: id, nature: type });

      // **Corriger un rattrapage publié le dépublie** : les élèves ont été
      // prévenus d'un jour, d'une heure, d'une salle. Republier les prévient
      // de nouveau ; garder la publication laisserait l'ancien avis faire foi.
      await accorderLaFaceColle(tx, id, type, face);
      if (activite?.ok) await accorderLActivite(tx, id, activite.cohorteId, activite.classeIds);
      await tx
        .update(collesRattrapages)
        .set({ publieLe: null, publiePar: null })
        .where(eq(collesRattrapages.periodeId, id));

      // Ses classes d'avant et d'après se recalculent : ce qu'elle remplaçait
      // revient, une période spéciale déplacée déplace ce qu'elle écarte (0.03.2).
      return [...classesAvant, ...(voulues ?? [])];
    };
    // Le geste ne calcule que ses jours : ceux d'avant et ceux d'après.
    const portee = { du: [avant.debutLe, debutLe].sort()[0], au: [avant.finLe, finLe].sort()[1] };

    if (request.nextUrl.searchParams.get('apercu') === '1') return NextResponse.json({ apercu: await apercu(base, geste, portee) });

    const calcul = await base.transaction(async (tx) => recalculerLesClasses(tx, await geste(tx), portee));
    await republierApres(request, calcul);

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'periode',
      objetId: id,
      detail: avant.etat === 'integree' ? `« ${libelle} » corrigée, ramenée à planifiée` : `« ${libelle} » corrigée`
    });

    // **L'effet large s'annonce** : une classe qui entre dans un devoir déjà
    // noté déplace l'échelle de tout le monde (règle 4).
    return NextResponse.json({
      id,
      etat: 'planifiee',
      avertissements: await nommerLesAvertissements(base, jugement.avertissements)
    });
  } catch (error) {
    logger.error('SIS : la période n’a pas pu se corriger', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}

/**
 * L'intégration, et son retrait.
 *
 * `{ integrer: true }` fait descendre une séance par jour et par classe, de la
 * date de début à celle de fin, aux heures de la période. `false` les retire.
 */
export async function PUT(request: NextRequest, contexte: { params: Promise<{ id: string }> }) {
  const verdict = await exigerEcran(request, 'agenda', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const { id } = await contexte.params;
  const corps = (await request.json().catch(() => ({}))) as { integrer?: unknown };
  const integrer = corps.integrer !== false;

  try {
    const periode = await laPeriode(id);
    if (!periode) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    /**
     * **Un trimestre ne descend pas.** Il n'a pas lieu, il encadre ce qui a
     * lieu — et il vaut pour toutes les classes. L'intégrer poserait quatre
     * vingt-dix jours de séances vides dans neuf classes. La base le refuse
     * aussi ; ici on le dit, parce qu'un refus muet ressemble à une panne.
     * Même règle pour la fenêtre du colloscope : les colles se calculent.
     */
    if ((!descendEnSeances(periode.type, await comportementsEnBase(baseSis())) || (NATURES_HORS_DE_L_AGENDA as readonly string[]).includes(periode.type)) && integrer) {
      return NextResponse.json({ error: 'trimestre_ne_descend_pas' }, { status: 400 });
    }

    const base = baseSis();
    let posees = 0;
    let gardees = 0;

    // **Un seul calcul** (0.03.2) : la période pose ou retire ses séances, et
    // l'emploi du temps de ses classes se recalcule — ce qu'elle remplace part,
    // et revient quand elle se retire.
    const geste = async (tx: Parameters<Parameters<typeof base.transaction>[0]>[0]) => {
      gardees = await retirerLesSeances(tx, id);
      // Retirée des emplois du temps, une épreuve d'activité n'est plus publiée (0.20.10).
      if (!integrer) await tx.update(periodes).set({ etat: 'planifiee', integreeLe: null, publieeLe: null }).where(eq(periodes.id, id));
      else posees = await poserLesSeances(tx, periode, periode.matiereId);
      return classesDuCalcul(tx, id);
    };
    const portee = { du: periode.debutLe, au: periode.finLe };

    if (request.nextUrl.searchParams.get('apercu') === '1') {
      const bilan = await apercu(base, geste, portee);
      if (!integrer) {
        // Les séances de la période elle-même, que le calcul ne compte pas : ce
        // sont elles qui partent (0.63.1) ; celles qui ont servi restent.
        const siennes = await base
          .select({ classeId: seances.classeId, classe: classes.nom, n: sql<number>`count(*)::int`, servies: sql<number>`count(*) filter (where ${aServi})::int` })
          .from(seances)
          .innerJoin(classes, eq(classes.id, seances.classeId))
          .where(eq(seances.periodeId, id))
          .groupBy(seances.classeId, classes.nom);
        for (const s of siennes) {
          const ligne = bilan.classes.find((c) => c.classeId === s.classeId);
          if (ligne) {
            ligne.retirees += s.n - s.servies;
            ligne.preservees += s.servies;
          } else bilan.classes.push({ classeId: s.classeId, classe: s.classe, posees: 0, retirees: s.n - s.servies, speciales: 0, corrigees: 0, gardees: 0, preservees: s.servies });
        }
      }
      return NextResponse.json({ apercu: bilan });
    }

    const bilan = await base.transaction(async (tx) => recalculerLesClasses(tx, await geste(tx), portee));
    await republierApres(request, bilan);

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'periode',
      objetId: id,
      detail: integrer
        ? `« ${periode.libelle} » intégrée, ${posees} séance(s) posée(s)`
        : `« ${periode.libelle} » retirée des emplois du temps${gardees > 0 ? `, ${gardees} conservée(s)` : ''}`
    });

    return NextResponse.json({ etat: integrer ? 'integree' : 'planifiee', seances: posees, conservees: gardees, bilan });
  } catch (error) {
    logger.error('SIS : l’intégration a échoué', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}

export async function DELETE(request: NextRequest, contexte: { params: Promise<{ id: string }> }) {
  const verdict = await exigerEcran(request, 'agenda', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const { id } = await contexte.params;

  try {
    const periode = await laPeriode(id);
    if (!periode) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    const base = baseSis();
    let gardees = 0;

    /**
     * **On refuse plutôt qu'on ne détache.** Un devoir sans événement n'a plus
     * de date, donc plus de trimestre, donc plus de bulletin où aller — et le
     * cas ne se présente que par erreur : on ne déprogramme pas un DS dont les
     * copies sont corrigées, puisqu'il a eu lieu.
     */
    const devoir = await devoirDeLaPeriode(base, id);

    const jugement = examinerLeChangement(
      {
        natureAvant: periode.type,
        natureApres: periode.type,
        classesAvant: await classesDeLaPeriode(base, id),
        classesApres: [],
        jourAvant: periode.debutLe,
        jourApres: periode.debutLe,
        supprime: true
      },
      devoir ? await notesParClasse(base, devoir.id) : {}
    );

    if (!jugement.ok) {
      return NextResponse.json(await nommerLeRefus(base, jugement.refus!), { status: 409 });
    }

    // Une échéance TIPE publiée vit dans le calendrier de ses classes : on
    // les repousse après le retrait, sans elle (0.90).
    const aRepousser = periode.type === NATURE_DU_TIPE ? await classesDeLaPeriode(base, id) : [];
    const sesClasses = await classesDeLaPeriode(base, id);

    await base.transaction(async (tx) => {
      gardees = await retirerLesSeances(tx, id);
      // L'entrée du devoir part avant la période : la clé étrangère n'est pas
      // en cascade, délibérément, pour que ce retrait se voie ici.
      if (devoir) await retirerLeDevoir(tx, id);
      await tx.delete(periodesClasses).where(eq(periodesClasses.periodeId, id));
      await tx.delete(periodes).where(eq(periodes.id, id));
      // Ce qu'elle remplaçait, ou écartait, revient (0.03.2).
      await recalculerLesClasses(tx, sesClasses, { du: periode.debutLe, au: periode.finLe });
    });

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'periode',
      objetId: id,
      detail: `« ${periode.libelle} » retirée${gardees > 0 ? `, ${gardees} séance(s) conservée(s)` : ''}`
    });

    // Les séances revenues vont au calendrier ; les échéances TIPE retirées, ci-dessous, aussitôt.
    await republierApres(request, sesClasses.filter((c) => !aRepousser.includes(c)));

    if (aRepousser.length) {
      const creds = await getStalwartCredentials(request);
      for (const classeId of aRepousser) {
        if (!creds) break;
        await pousserLaClasse(creds, base, classeId).catch((error) =>
          logger.warn('SIS : le calendrier d’une classe garde une échéance retirée', { classeId, error: error instanceof Error ? error.message : 'inconnu' })
        );
      }
    }

    return NextResponse.json({ conservees: gardees });
  } catch (error) {
    logger.error('SIS : la période n’a pas pu se retirer', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
