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
import { NextRequest, NextResponse } from 'next/server';
import { asc, eq } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { classes, periodes, periodesClasses } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { accorderLeDevoir, devoirsDesPeriodes } from '@/lib/sis/devoir-en-base';
import { faceMetierLisible } from '@/lib/sis/devoir-corps';
import { matiereConnue } from '@/lib/sis/devoir-en-base';
import { porteeDeLaPersonne, tientLeTemps } from '@/lib/sis/portee';
import { tracer } from '@/lib/sis/trace';
import { estUneNatureDePeriode } from '@/lib/sis/natures';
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
        etat: periodes.etat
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
    const visibles = portee.toutes
      ? lignes
      : lignes.filter((p) =>
          liens.some((l) => l.periodeId === p.id && sienne.has(l.classeId))
        );

    /**
     * La face métier des devoirs. Sans elle, ouvrir un devoir pour corriger sa
     * date afficherait un barème vide, et l'enregistrer l'aurait effacé.
     */
    const faces = new Map(
      (await devoirsDesPeriodes(base, visibles.map((p) => p.id))).map((d) => [d.periodeId, d])
    );

    return NextResponse.json({
      periodes: visibles.map((p) => ({
        ...p,
        matiereId: faces.get(p.id)?.matiereId ?? null,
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
  /** La face métier, quand la nature est `devoir` (chantier 0.04, règle 6). */
  matiereId?: unknown;
  bareme?: unknown;
  coefficient?: unknown;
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
  if (!estUneNatureDePeriode(type)) {
    return NextResponse.json({ error: 'type_inconnu', champs: ['type'] }, { status: 400 });
  }
  if (finLe < debutLe) {
    return NextResponse.json({ error: 'dates_inversees', champs: ['finLe'] }, { status: 400 });
  }

  /**
   * **Un devoir naît dans l'agenda, et nulle part ailleurs** (règle 6). Il
   * naît donc **avec** sa face métier : une entrée sans barème serait une
   * entrée qu'il faudrait aller compléter dans un second écran, et rien ne
   * garantirait qu'on y aille.
   */
  const face = type === 'devoir' ? faceMetierLisible(corps as Record<string, unknown>) : null;

  if (face && !face.ok) {
    return NextResponse.json({ error: face.erreur, champs: face.champs }, { status: 400 });
  }

  try {
    const base = baseSis();
    const connues = new Set((await base.select({ id: classes.id }).from(classes)).map((c) => c.id));
    const voulues = (Array.isArray(corps.classeIds) ? corps.classeIds : []).filter(
      (c): c is string => typeof c === 'string' && connues.has(c)
    );

    // **Une matière inconnue est un refus, pas une panne.** Sans ce contrôle,
    // la clé étrangère l'attrapait — et la route rendait 503 « base
    // injoignable », alors que la base allait très bien et refusait à raison.
    if (face && face.ok && !(await matiereConnue(base, face.face.matiereId))) {
      return NextResponse.json({ error: 'matiere_inconnue', champs: ['matiereId'] }, { status: 400 });
    }

    const id = crypto.randomUUID();

    await base.transaction(async (tx) => {
      // Née planifiée : une période qui descendrait en naissant retirerait à
      // la scolarité le temps de se relire.
      await tx.insert(periodes).values({ id, annee, libelle, type, debutLe, finLe, heureDebut, heureFin });

      if (voulues.length > 0) {
        await tx.insert(periodesClasses).values(voulues.map((classeId) => ({ periodeId: id, classeId })));
      }

      // Du même geste : les classes ne sont écrites qu'une fois, et l'entrée
      // du devoir ne peut pas diverger de l'événement qui la porte.
      await accorderLeDevoir(tx, {
        periodeId: id,
        nature: type,
        face: face && face.ok ? face.face : null,
        parId: null
      });
    });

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
