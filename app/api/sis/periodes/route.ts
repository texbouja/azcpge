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
import { tracer } from '@/lib/sis/trace';
import { logger } from '@/lib/logger';

const TYPES = new Set(['trimestre', 'vacance', 'concentration', 'conseil', 'atelier', 'devoir', 'concours']);

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'agenda', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  try {
    const base = baseSis();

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

    return NextResponse.json({
      periodes: lignes.map((p) => ({
        ...p,
        classes: liens.filter((l) => l.periodeId === p.id).map((l) => l.classe),
        // Les identifiants aussi : la fenêtre de correction coche des classes,
        // et un nom ne se recoche pas.
        classeIds: liens.filter((l) => l.periodeId === p.id).map((l) => l.classeId)
      })),
      peutEcrire: verdict.garde.acces === 'ecriture'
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
  if (!TYPES.has(type)) {
    return NextResponse.json({ error: 'type_inconnu', champs: ['type'] }, { status: 400 });
  }
  if (finLe < debutLe) {
    return NextResponse.json({ error: 'dates_inversees', champs: ['finLe'] }, { status: 400 });
  }

  try {
    const base = baseSis();
    const connues = new Set((await base.select({ id: classes.id }).from(classes)).map((c) => c.id));
    const voulues = (Array.isArray(corps.classeIds) ? corps.classeIds : []).filter(
      (c): c is string => typeof c === 'string' && connues.has(c)
    );

    const id = crypto.randomUUID();

    await base.transaction(async (tx) => {
      // Née planifiée : une période qui descendrait en naissant retirerait à
      // la scolarité le temps de se relire.
      await tx.insert(periodes).values({ id, annee, libelle, type, debutLe, finLe, heureDebut, heureFin });

      if (voulues.length > 0) {
        await tx.insert(periodesClasses).values(voulues.map((classeId) => ({ periodeId: id, classeId })));
      }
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
