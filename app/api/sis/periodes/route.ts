/**
 * L'agenda de l'année — les périodes, et leur descente.
 *
 * Une période, c'est ce qui a une durée mais pas de récurrence : un trimestre,
 * des vacances, un concours blanc sur trois jours, un conseil.
 *
 * **Deux états, et la différence se voit.** *Planifiée* : elle n'existe que
 * dans cet écran. *Intégrée* : ses séances sont dans les emplois du temps et
 * les feuilles d'appel. L'intégration est un bouton à part — on ne publie pas
 * en enregistrant un formulaire, **parce que publier fait sonner deux cents
 * téléphones**.
 */
import { republierApres } from '@/lib/sis/republier-apres';
import { NextRequest, NextResponse } from 'next/server';
import { asc, eq } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { classes, periodes, periodesClasses } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { devoirsDesPeriodes, matiereConnue } from '@/lib/sis/devoir-en-base';
import { porteeDeLaPersonne, tientLeTemps } from '@/lib/sis/portee';
import { tracer } from '@/lib/sis/trace';
import { comportementsEnBase, estProposee } from '@/lib/sis/natures-en-base';
import { accorderLActivite, activitesDesEvenements, lireLActivite, NATURE_DE_L_ACTIVITE } from '@/lib/sis/activite-agenda';
import { descendEnSeances, NATURE_DU_RATTRAPAGE, NATURE_DU_TIPE, NATURES_HORS_DE_L_AGENDA, sorteDEcheance } from '@/lib/sis/natures';
import { lireLaFaceColle } from '@/lib/sis/rattrapage';
import { accorderLaFaceColle, facesDesRattrapages, fauteDeLaFace } from '@/lib/sis/rattrapage-en-base';
import { apercu, recalculerLesClasses } from '@/lib/sis/temps-en-base';
import { logger } from '@/lib/logger';


export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'agenda', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  try {
    const base = baseSis();
    const peutEcrire = verdict.garde.ecrit('agenda');
    const portee = await porteeDeLaPersonne(base, verdict.garde.adresse, tientLeTemps(verdict.garde));

    const lignes = await base
      .select({
        id: periodes.id,
        annee: periodes.annee,
        libelle: periodes.libelle,
        type: periodes.type,
        debutLe: periodes.debutLe,
        finLe: periodes.finLe,
        heureDebut: periodes.heureDebut,
        heureFin: periodes.heureFin,
        etat: periodes.etat,
        matiereId: periodes.matiereId,
        sorte: periodes.sorte,
        description: periodes.description,
        remplace: periodes.remplace,
        salle: periodes.salle,
        publieeLe: periodes.publieeLe
      })
      .from(periodes)
      // Dans l'ordre des dates, parce que c'est l'ordre dans lequel l'année
      // arrive.
      .orderBy(asc(periodes.debutLe));

    const liens = await base
      .select({ periodeId: periodesClasses.periodeId, classeId: periodesClasses.classeId, classe: classes.nom })
      .from(periodesClasses)
      .leftJoin(classes, eq(classes.id, periodesClasses.classeId));

    /**
     * **L'agenda se borne à ce qui concerne la personne.** Une période porte
     * les classes qu'elle vise ; qui ne tient pas le temps ne voit que celles
     * qui touchent les siennes — un professeur, ses classes ; un élève, la
     * sienne.
     *
     * Le trimestre reste visible de tous sans cas particulier : il vise
     * **toutes** les classes, et il tombe donc dans la portée de chacun. Une
     * exception écrite ici pour lui aurait été à maintenir ; celle-là se
     * maintient toute seule.
     */
    const sienne = new Set(portee.classes.map((c) => c.id));
    // Le conseil n'est plus de l'Agenda (24 oct.).
    const deLAgenda = lignes.filter((p) => !(NATURES_HORS_DE_L_AGENDA as readonly string[]).includes(p.type));
    const visibles = portee.toutes
      ? deLAgenda
      : deLAgenda.filter((p) =>
          liens.some((l) => l.periodeId === p.id && sienne.has(l.classeId))
        );

    /**
     * La face métier des devoirs. Sans elle, ouvrir un devoir pour corriger sa
     * date afficherait un barème vide, et l'enregistrer l'aurait effacé.
     */
    const faces = new Map(
      (await devoirsDesPeriodes(base, visibles.map((p) => p.id))).map((d) => [d.periodeId, d])
    );
    // La face des rattrapages de colle : groupes, colleur, salle, publication.
    const colles = new Map(
      (
        await facesDesRattrapages(
          base,
          visibles.filter((p) => p.type === NATURE_DU_RATTRAPAGE).map((p) => p.id)
        )
      ).map((c) => [c.periodeId, c])
    );

    // L'activité d'un événement d'activité (0.20.10) : son nom tient lieu de nature.
    const activites = await activitesDesEvenements(base, visibles.filter((p) => p.type === NATURE_DE_L_ACTIVITE).map((p) => p.id));

    return NextResponse.json({
      periodes: visibles.map((p) => ({
        ...p,
        activite: activites.get(p.id) ?? null,
        // La matière est déjà dans `p` : elle est de l'événement. Ce que
        // `faces` ajoute, c'est **si** il est publié, et ce que l'écran des
        // devoirs en a décidé.
        publie: p.type === NATURE_DU_RATTRAPAGE ? !!colles.get(p.id)?.publieLe : p.type === NATURE_DE_L_ACTIVITE ? !!p.publieeLe : faces.has(p.id),
        groupes: colles.get(p.id)?.groupes ?? [],
        // Ses élèves nommés (0.22.16) : leurs identifiants, et leurs noms pour l'écran.
        eleves: colles.get(p.id)?.eleves ?? [],
        nommes: colles.get(p.id)?.nommes ?? [],
        colleurId: colles.get(p.id)?.colleurId ?? null,
        colleur: colles.get(p.id)?.colleur ?? null,
        // La salle du rattrapage vit dans sa face ; celle d'une autre période, dans la période (0.03.10).
        salle: p.type === NATURE_DU_RATTRAPAGE ? (colles.get(p.id)?.salle ?? null) : (p.salle ?? null),
        bareme: faces.get(p.id)?.bareme ?? null,
        coefficient: faces.get(p.id)?.coefficient ?? null,
        classes: liens.filter((l) => l.periodeId === p.id).map((l) => l.classe),
        // Les identifiants aussi : la fenêtre de correction coche des classes,
        // et un nom ne se recoche pas.
        classeIds: liens.filter((l) => l.periodeId === p.id).map((l) => l.classeId)
      })),
      peutEcrire
    });
  } catch (error) {
    logger.error('SIS : l’agenda a échoué', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}

interface Corps {
  libelle?: unknown;
  type?: unknown;
  annee?: unknown;
  debutLe?: unknown;
  finLe?: unknown;
  heureDebut?: unknown;
  heureFin?: unknown;
  classeIds?: unknown;
  /** La matière de l'événement, connue dès la programmation. */
  matiereId?: unknown;
  /** Une échéance TIPE : du concours ou du centre (0.90). */
  sorte?: unknown;
  /** Ce que l'élève y fait, en Markdown (0.90). */
  description?: unknown;
  /** Faux : « Ne pas remplacer » (0.03.2). */
  remplace?: unknown;
  /** Un rattrapage de colle : ses groupes, son colleur, sa salle. */
  groupes?: unknown;
  /** Un événement d'activité (0.20.10) : son activité. */
  cohorteId?: unknown;
  colleurId?: unknown;
  salle?: unknown;
}

const texte = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

export async function POST(request: NextRequest) {
  const verdict = await exigerEcran(request, 'agenda', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const corps = (await request.json().catch(() => ({}))) as Corps;

  const libelle = texte(corps.libelle);
  const type = texte(corps.type);
  const annee = texte(corps.annee);
  const debutLe = texte(corps.debutLe);
  const finLe = texte(corps.finLe);
  const heureDebut = texte(corps.heureDebut) || '08:00';
  const heureFin = texte(corps.heureFin) || '18:00';

  const manquants = [!libelle && 'libelle', !annee && 'annee', !debutLe && 'debutLe', !finLe && 'finLe'].filter(
    Boolean
  );

  if (manquants.length > 0) {
    return NextResponse.json({ error: 'champs_manquants', champs: manquants }, { status: 400 });
  }
  if (finLe < debutLe) {
    return NextResponse.json({ error: 'dates_inversees', champs: ['finLe'] }, { status: 400 });
  }

  try {
    const base = baseSis();
    // Une *Nature* que la direction propose dans l'Agenda (0.03.10) — ou une activité du LMS (0.20.10).
    const activite = type === NATURE_DE_L_ACTIVITE ? await lireLActivite(base, { cohorteId: corps.cohorteId, annee, debutLe, finLe }) : null;
    if (activite && !activite.ok) return NextResponse.json({ error: activite.error, champs: activite.champs }, { status: 400 });
    if (!activite && !(await estProposee(base, type, 'periode'))) return NextResponse.json({ error: 'type_inconnu', champs: ['type'] }, { status: 400 });
    const connues = new Set((await base.select({ id: classes.id }).from(classes)).map((c) => c.id));
    // Les classes d'un événement d'activité sont celles de ses membres : elles ne se choisissent pas.
    const voulues = activite?.ok
      ? activite.classeIds
      : (Array.isArray(corps.classeIds) ? corps.classeIds : []).filter((c): c is string => typeof c === 'string' && connues.has(c));


    // **Une matière inconnue est un refus, pas une panne.** Sans ce contrôle
    // la clé étrangère l'attrape, et la route rend 503 « base injoignable »
    // alors que la base va très bien et refuse à raison.
    // Une échéance TIPE n'a pas de matière : tous les encadrants la tiennent.
    const matiereId = type === NATURE_DU_TIPE ? null : texte(corps.matiereId) || null;
    const sorte = type === NATURE_DU_TIPE ? sorteDEcheance(corps.sorte) : null;
    const description = type === NATURE_DU_TIPE && typeof corps.description === 'string' ? corps.description.trim().slice(0, 4000) || null : null;

    // **Un devoir porte sa matière** : sans elle, ses notes n'ont pas de
    // colonne au bulletin et sa feuille pas de correcteur.
    if (type === 'devoir' && !matiereId) {
      return NextResponse.json({ error: 'matiere_requise', champs: ['matiereId'] }, { status: 400 });
    }
    if (matiereId && !(await matiereConnue(base, matiereId))) {
      return NextResponse.json({ error: 'matiere_inconnue', champs: ['matiereId'] }, { status: 400 });
    }

    // **Le rattrapage de colle porte ses groupes et son colleur** (0.22). Ils
    // se vérifient ici ; ce qui manque ne se refuse qu'à la publication.
    const lecture = lireLaFaceColle(corps as Record<string, unknown>);
    if (!lecture.ok) return NextResponse.json({ error: lecture.error, champs: lecture.champs }, { status: 400 });
    const face = type === NATURE_DU_RATTRAPAGE ? lecture.face : null;
    const faute = face ? await fauteDeLaFace(base, face, voulues, annee) : null;
    if (faute) {
      return NextResponse.json(
        { error: faute === 'groupes' ? 'groupe_colle_inconnu' : faute === 'eleves' ? 'eleve_hors_classe' : 'colleur_inconnu', champs: [faute] },
        { status: 400 }
      );
    }

    // La salle de ses séances, pour ce qui en pose (0.03.10) ; vide, rien. Le rattrapage la tient dans sa face.
    const salleDeLaPeriode = type !== NATURE_DU_RATTRAPAGE && descendEnSeances(type, await comportementsEnBase(base)) ? texte(corps.salle).slice(0, 60) || null : null;
    const id = crypto.randomUUID();

    const geste = async (tx: Parameters<Parameters<typeof base.transaction>[0]>[0]) => {
      // Née planifiée : une période qui descendrait en naissant retirerait à
      // la scolarité le temps de se relire.
      await tx
        .insert(periodes)
        .values({ id, annee, libelle, type, debutLe, finLe, heureDebut, heureFin, matiereId, sorte, description, salle: salleDeLaPeriode, remplace: corps.remplace !== false });

      if (voulues.length > 0) {
        await tx.insert(periodesClasses).values(voulues.map((classeId) => ({ periodeId: id, classeId })));
      }

      await accorderLaFaceColle(tx, id, type, face);
      if (activite?.ok) await accorderLActivite(tx, id, activite.cohorteId, activite.classeIds);
      // Une période spéciale écarte dès sa naissance ce que les règles posaient (0.03.2).
      return voulues;
    };

    // Le geste ne calcule que ses jours.
    const portee = { du: debutLe, au: finLe };
    if (request.nextUrl.searchParams.get('apercu') === '1') return NextResponse.json({ apercu: await apercu(base, geste, portee) });

    const calcul = await base.transaction(async (tx) => recalculerLesClasses(tx, await geste(tx), portee));
    await republierApres(request, calcul);

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'periode',
      objetId: id,
      detail: `${type} « ${libelle} » du ${debutLe} au ${finLe}, ${voulues.length} classe(s)`
    });

    return NextResponse.json({ id }, { status: 201 });
  } catch (error) {
    logger.error('SIS : la période n’a pas pu s’écrire', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
