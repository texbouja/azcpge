import { NextRequest, NextResponse } from 'next/server';
import { tracer } from '@/lib/sis/trace';
import { laColleEvaluee } from '@/lib/lms/planche-route';
import { lesPlanches } from '@/lib/lms/planche';
import { absentsDeLaSeance, baremeDe, DELAI_DE_CLOTURE_ACTIF, ecrireLEvaluation, poserLaGrille, echeanceDeLEvaluation, estEntiere, lesEvaluations, lireLesEvaluations, noteDe, rapportAEnvoyer } from '@/lib/lms/evaluation';
import { echec } from '@/lib/lms/reponses';
import { personneParAdresse } from '@/lib/lms/groupes-en-base';
import { laVoie } from '@/lib/lms/voie';
import { publicationDe } from '@/lib/lms/publication';

/**
 * GET / PUT /api/lms/colles/evaluations — **l'évaluation d'une colle** (0.22,
 * lot 7), élève par élève, au colleur du créneau seul ; pour tout autre, elle
 * n'existe pas (404). Elle s'ouvre au début du créneau, se clôt par le
 * colleur, et d'elle-même 24 h après la fin du créneau (lot 7.1).
 */
export async function GET(request: NextRequest) {
  try {
    const p = request.nextUrl.searchParams;
    const creneauId = p.get('creneau') ?? '';
    const semaine = p.get('semaine') ?? '';
    const c = await laColleEvaluee(request, creneauId, semaine);
    if ('reponse' in c) return c.reponse;
    const [evaluations, absents, { programme }, personneId, publication] = await Promise.all([
      lesEvaluations(c.acteur.base, creneauId, semaine, c.colle.seanceId),
      absentsDeLaSeance(c.acteur.base, c.colle.seanceId),
      lesPlanches(c.acteur.base, creneauId, semaine),
      personneParAdresse(c.acteur.base, c.acteur.adresse),
      publicationDe(c.acteur, creneauId, semaine)
    ]);
    const { voie, enonces } = personneId ? await laVoie(c.acteur.base, personneId) : { voie: 'intention' as const, enonces: true };
    return NextResponse.json({
      /** Ce que la zone « Informations » montre (lot 7.2). */
      infos: { matiere: c.colle.matiere, colleur: c.colle.colleur, creneau: c.colle.creneau, salle: c.colle.salle, groupe: c.colle.groupe, programme },
      etat: c.etat,
      ouverte: c.etat === 'ouverte',
      /** Close, son colleur ou la direction la rouvre pour la corriger (0.22.18). */
      rouvrable: c.etat === 'close',
      /** La direction, sur la colle d'un autre : elle corrige, elle ne publie pas. */
      parLaDirection: c.parLaDirection,
      /** Avant la mise en service : ni appel à faire, ni fiche exigée de chacun pour clore (0.22.18). */
      avantLaMiseEnService: c.avantLaMiseEnService,
      /** La voie du colleur et la publication de la colle (0.22.2, lot 4). */
      voie,
      /** Le colleur joint-il ses énoncés aux rapports (11 nov. 2026) ? */
      enonces,
      publication,
      /** L'heure murale où elle se ferme d'elle-même ; aucune tant que le délai est suspendu. */
      echeance: DELAI_DE_CLOTURE_ACTIF ? echeanceDeLEvaluation(c.colle.fin) : null,
      /** La séance : son appel porte les absences (*Absences* du SIS). */
      seanceId: c.colle.seanceId,
      appelFait: c.colle.appelFait,
      bareme: baremeDe(c.grille),
      grille: c.grille,
      /** Les grilles de la matière, et celle de la colle (0.22.12) : posée, ou seulement proposée. */
      grilles: c.grilleDeLaColle.grilles.map(({ id, nom, parDefaut, rubriques }) => ({ id, nom, parDefaut, bareme: baremeDe(rubriques) })),
      grilleId: c.grilleDeLaColle.grille?.id ?? null,
      grilleChoisie: c.grilleDeLaColle.choisie,
      eleves: c.colle.eleves.map(({ email: _email, ...e }) => {
        const ev = evaluations.find((x) => x.eleveId === e.id);
        return {
          ...e,
          absent: absents.has(e.id),
          evaluation: ev && {
            observations: ev.observations,
            notes: ev.notes,
            note: noteDe(ev, c.grille),
            rapportEnvoyeLe: ev.rapportEnvoyeLe,
            entiere: estEntiere(ev.notes, c.grille),
            // Un rapport ne part que d'une fiche entière.
            rapportAEnvoyer: estEntiere(ev.notes, c.grille) && rapportAEnvoyer(ev)
          }
        };
      })
    });
  } catch (error) {
    return echec(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const creneauId = typeof corps.creneauId === 'string' ? corps.creneauId : '';
    const semaine = typeof corps.semaine === 'string' ? corps.semaine : '';
    const c = await laColleEvaluee(request, creneauId, semaine);
    if ('reponse' in c) return c.reponse;
    if (c.etat !== 'ouverte') return NextResponse.json({ error: c.etat === 'a_venir' ? 'colle_a_venir' : 'evaluation_close' }, { status: 409 });
    // Une matière sans grille ne s'évalue pas : la direction la pose d'abord.
    if (!c.grilleDeLaColle.grille) return NextResponse.json({ error: 'grille_absente' }, { status: 409 });
    // La grille de la colle (0.22.12) : celle qu'envoie le colleur, sinon la sienne ; une colle close n'arrive pas ici.
    const demandee = typeof corps.grilleId === 'string' ? c.grilleDeLaColle.grilles.find((g) => g.id === corps.grilleId) : c.grilleDeLaColle.grille;
    if (!demandee) return NextResponse.json({ error: 'grille_inconnue', champs: ['grilleId'] }, { status: 400 });
    if (!demandee.rubriques.length) return NextResponse.json({ error: 'grille_absente' }, { status: 409 });
    const grille = demandee.rubriques;
    const lu = lireLesEvaluations(corps, grille);
    if (!lu.ok) return NextResponse.json({ error: lu.error, champs: [lu.champ], eleveId: lu.eleveId }, { status: 400 });
    // Une évaluation ne s'écrit que pour un élève de cette colle, cette semaine-là.
    const hors = lu.evaluations.find((e) => !c.colle.eleves.some((x) => x.id === e.eleveId));
    if (hors) return NextResponse.json({ error: 'eleve_hors_colle', eleveId: hors.eleveId }, { status: 400 });
    // Un absent à l'appel n'est pas évalué : son absence suit son cours dans *Absences*.
    const absents = await absentsDeLaSeance(c.acteur.base, c.colle.seanceId);
    const absent = lu.evaluations.find((e) => absents.has(e.eleveId));
    if (absent) return NextResponse.json({ error: 'eleve_absent', eleveId: absent.eleveId }, { status: 409 });

    if (!c.grilleDeLaColle.choisie || demandee.id !== c.grilleDeLaColle.grille.id) {
      await poserLaGrille(c.acteur.base, creneauId, semaine, demandee.id, grille.map((r) => r.id));
    }
    for (const e of lu.evaluations) await ecrireLEvaluation(c.acteur.base, creneauId, semaine, e, c.acteur.adresse);

    await tracer({
      sujet: c.acteur.adresse,
      role: c.garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'evaluation_de_colle',
      objetId: `${creneauId}|${semaine}`,
      detail: lu.evaluations
        .map((e) => `${c.colle.eleves.find((x) => x.id === e.eleveId)?.nom} ${noteDe({ ...e, absent: false }, grille) ?? 'brouillon'}`)
        .join(' ; ')
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return echec(error);
  }
}
