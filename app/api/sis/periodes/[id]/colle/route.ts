/**
 * **Publier un rattrapage de colle** (chantier 0.22, lot 4) — l'équivalent de
 * la publication d'un DS.
 *
 * L'Agenda accepte un rattrapage incomplet : le staff le programme avant de
 * savoir tout. **Publier exige ce qu'il faut** — une classe, ses groupes, la
 * matière, le colleur, un jour — et le fait entrer dans le flux des colles.
 *
 * **Publier prévient** les élèves des groupes et le colleur, par le courrier
 * du staff qui agit (décision 8). L'avis part d'abord ; la publication ne
 * s'écrit qu'ensuite. Un avis qui échoue ne laisse donc rien de publié que
 * personne n'aurait appris : le staff recommence.
 *
 * **Publié, il descend en séances** `colle`, une par groupe : emploi du
 * temps, feuille d'appel, Calendrier de la classe, *Ma semaine*. Dépublié,
 * elles repartent — sauf celles dont l'appel est fait.
 *
 * `{ publier: false }` retire le rattrapage du flux, sans avis.
 */
import { NextRequest, NextResponse } from 'next/server';
import { eq, inArray, sql } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { classes, collesRattrapages, matieres, periodes, personnes } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { expedierCourrier } from '@/lib/sis/courrier';
import { classesDeLaPeriode } from '@/lib/sis/devoir-en-base';
import { NATURE_DU_RATTRAPAGE } from '@/lib/sis/natures';
import { avisDeRattrapage, manqueAPublier } from '@/lib/sis/rattrapage';
import { elevesDesGroupes, facesDesRattrapages } from '@/lib/sis/rattrapage-en-base';
import { tracer } from '@/lib/sis/trace';
import { poserLeRattrapage, retirerLesSeances } from '@/lib/sis/seances-de-la-periode';
import { logger } from '@/lib/logger';

export async function PUT(request: NextRequest, contexte: { params: Promise<{ id: string }> }) {
  const verdict = await exigerEcran(request, 'agenda', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const { id } = await contexte.params;
  const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const publier = corps.publier !== false;

  try {
    const base = baseSis();

    const [periode] = await base.select().from(periodes).where(eq(periodes.id, id)).limit(1);
    // 404 et non 403 : le refus ne renseigne pas sur l'existence.
    if (!periode || periode.type !== NATURE_DU_RATTRAPAGE) {
      return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    }

    const trace = (detail: string) =>
      tracer({
        sujet: garde.adresse,
        role: garde.session.roles[0] ?? 'inconnu',
        genre: 'ecriture',
        objet: 'colle_rattrapage',
        objetId: id,
        detail
      });

    if (!publier) {
      await base.transaction(async (tx) => {
        await retirerLesSeances(tx, id);
        await tx.update(collesRattrapages).set({ publieLe: null, publiePar: null }).where(eq(collesRattrapages.periodeId, id));
      });
      await trace(`« ${periode.libelle} » dépubliée`);
      return NextResponse.json({ publie: false });
    }

    const [face] = await facesDesRattrapages(base, [id]);
    const classeIds = await classesDeLaPeriode(base, id);
    const manque = manqueAPublier({
      classeIds,
      matiereId: periode.matiereId,
      debutLe: periode.debutLe,
      finLe: periode.finLe,
      groupes: face?.groupes ?? [],
      eleves: face?.eleves ?? [],
      colleurId: face?.colleurId ?? null,
      salle: face?.salle ?? null
    });
    if (!face || manque.length) {
      return NextResponse.json({ error: 'rattrapage_incomplet', champs: face ? manque : ['groupes', 'colleurId'] }, { status: 400 });
    }

    const creds = await getStalwartCredentials(request);
    if (!creds) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });

    const [[classe], [matiere], [colleur]] = await Promise.all([
      base.select({ nom: sql<string>`string_agg(${classes.nom}, ', ' ORDER BY ${classes.nom})` }).from(classes).where(inArray(classes.id, classeIds)).limit(1),
      base.select({ nom: matieres.nom }).from(matieres).where(eq(matieres.id, periode.matiereId as string)).limit(1),
      base.select({ email: personnes.email }).from(personnes).where(eq(personnes.id, face.colleurId as string)).limit(1)
    ]);
    // Les élèves des groupes, et ceux que le rattrapage nomme (0.22.16).
    const nommes = face.eleves?.length
      ? (await base.select({ email: personnes.email }).from(personnes).where(inArray(personnes.id, face.eleves))).map((p) => p.email).filter((e): e is string => !!e)
      : [];
    const eleves = [...new Set([...(await elevesDesGroupes(base, classeIds[0], periode.annee, face.groupes)), ...nommes])];

    const avis = avisDeRattrapage({
      matiere: matiere?.nom ?? '',
      classe: classe?.nom ?? '',
      groupes: face.groupes,
      colleur: face.colleur ?? '',
      jour: periode.debutLe,
      heureDebut: periode.heureDebut,
      heureFin: periode.heureFin,
      salle: face.salle
    });

    // Le colleur en destinataire, les élèves en copie cachée : aucun ne lit
    // l'adresse des autres.
    try {
      await expedierCourrier(creds, {
        destinataire: colleur?.email ?? garde.adresse,
        copiesCachees: eleves,
        sujet: avis.sujet,
        corps: avis.corps,
        lien: '/sis/ma-semaine'
      });
    } catch (error) {
      logger.warn('SIS : l’avis de rattrapage n’est pas parti', {
        error: error instanceof Error ? error.message : 'inconnu'
      });
      return NextResponse.json({ error: 'avis_non_parti' }, { status: 502 });
    }

    const posees = await base.transaction(async (tx) => {
      // Republier ne double rien : ce qu'une publication précédente a posé s'en va.
      await retirerLesSeances(tx, id);
      const n = await poserLeRattrapage(tx, {
        ...periode,
        classeId: classeIds[0],
        // Ses classes : un rattrapage réunit des élèves nommés de plusieurs classes (0.22.16, lot 4).
        classeIds,
        matiereId: periode.matiereId as string,
        groupes: face.groupes,
        eleves: face.eleves ?? [],
        colleurId: face.colleurId as string,
        salle: face.salle,
        par: garde.adresse
      });
      await tx
        .update(collesRattrapages)
        .set({ publieLe: new Date(), publiePar: garde.adresse })
        .where(eq(collesRattrapages.periodeId, id));
      return n;
    });

    await trace(`« ${periode.libelle} » publiée · ${face.groupes.join(', ')} · ${eleves.length} élève(s) prévenu(s) · ${posees} séance(s)`);

    return NextResponse.json({ publie: true, prevenus: eleves.length });
  } catch (error) {
    logger.error('SIS : le rattrapage n’a pas pu se publier', {
      error: error instanceof Error ? error.message : 'inconnu'
    });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
