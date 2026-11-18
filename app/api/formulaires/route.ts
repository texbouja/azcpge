/**
 * **Les formulaires d'un espace** (chantier 0.68).
 *
 * GET `?espace=mur&categorie=restauration` — un écran de *Mur › Formulaires* ;
 * GET `?espace=lms&classe=…&matiere=…` — les quiz d'un cours ;
 * GET `?espace=lms&cohorte=…` — ceux d'une activité.
 * POST — en écrire un, en brouillon : `{ nature, espace, categorie | classeId
 * + matiereId | cohorteId, titre, definition, anonyme, modifiable,
 * correction, ouvreLe, fermeLe }` ; au Mur, le public des annonces
 * (`classeIds`, `eleves`, `professeurs`).
 */
import { NextRequest, NextResponse } from 'next/server';
import { acteurDe } from '@/lib/lms/acces';
import { publicDemande } from '@/lib/lms/mur-route';
import { entrer, lireLesReglages } from '@/lib/formulaires/route';
import { CATEGORIES_DU_MUR, ecritAuMur, litLaCategorie, poseUnQuiz } from '@/lib/formulaires/acces';
import { ouvertAuxQuiz } from '@/lib/lms/quiz-cours';
import { creerLeFormulaire, formulairesDeLEspace, type PublicDuFormulaire } from '@/lib/formulaires/en-base';
import { tracer } from '@/lib/sis/trace';
import { heureMuraleDuCentre } from '@/lib/sis/horloge';
import { logger } from '@/lib/logger';

export async function GET(request: NextRequest) {
  const e = await entrer(request);
  if (!e.ok) return e.reponse;
  const p = request.nextUrl.searchParams;
  try {
    if (p.get('espace') === 'mur') {
      const categorie = p.get('categorie') ?? '';
      if (!(CATEGORIES_DU_MUR as readonly string[]).includes(categorie)) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
      const gerer = ecritAuMur(e.garde);
      const lire = litLaCategorie(e.garde, categorie);
      const liste = await formulairesDeLEspace(e.base, { espace: 'mur', annee: e.anneeCourante, categorie, personneId: e.personneId, gerer, lire }, new Date());
      return NextResponse.json({ formulaires: liste.map(muraliser(e.fuseau)), ecrire: gerer, lire });
    }
    const acteur = await acteurDe(request, e.garde);
    if (!acteur) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
    const cohorteId = p.get('cohorte') ?? '';
    const classeId = p.get('classe') ?? '';
    const matiereId = p.get('matiere') ?? '';
    const ou = cohorteId ? { cohorteId } : { classeId, matiereId };
    if (!cohorteId && (!classeId || !matiereId)) return NextResponse.json({ error: 'cours_manquant' }, { status: 400 });
    const pose = poseUnQuiz(acteur, ou);
    const gerer = pose || acteur.tout;
    const liste = await formulairesDeLEspace(e.base, { espace: 'lms', annee: e.anneeCourante, ...(cohorteId ? { cohorteId } : { classeId, matiereId }), personneId: e.personneId, gerer }, new Date());
    return NextResponse.json({ formulaires: liste.map(muraliser(e.fuseau)), ecrire: pose });
  } catch (error) {
    logger.error('Formulaires : la liste ne s’est pas lue', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  const e = await entrer(request);
  if (!e.ok) return e.reponse;
  const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const lecture = lireLesReglages(corps, e.fuseau);
  if (!lecture.ok) return NextResponse.json(lecture, { status: 400 });
  try {
    let espace: 'mur' | 'lms';
    let categorie: string | null = null;
    let matiereId: string | null = null;
    let lePublic: PublicDuFormulaire;
    if (corps.espace === 'mur') {
      if (!ecritAuMur(e.garde)) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
      if (!(CATEGORIES_DU_MUR as readonly string[]).includes(String(corps.categorie))) return NextResponse.json({ error: 'categorie_inconnue', champs: ['categorie'] }, { status: 400 });
      espace = 'mur';
      categorie = String(corps.categorie);
      lePublic = await publicDemande(e, corps);
      if (!lePublic.classes.length && !lePublic.personnes.length) return NextResponse.json({ error: 'public_manquant', champs: ['public'] }, { status: 400 });
    } else {
      const acteur = await acteurDe(request, e.garde);
      if (!acteur) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
      const cohorteId = typeof corps.cohorteId === 'string' ? corps.cohorteId : '';
      const classeId = typeof corps.classeId === 'string' ? corps.classeId : '';
      matiereId = typeof corps.matiereId === 'string' && corps.matiereId ? corps.matiereId : null;
      const ou = cohorteId ? { cohorteId } : { classeId, matiereId: matiereId ?? '' };
      if (!poseUnQuiz(acteur, ou)) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
      // Un cours, une activité qui ne sont pas ouverts aux quiz n'en reçoivent pas (0.68.2).
      if (!(await ouvertAuxQuiz(e.base, cohorteId ? { cohorteId } : { annee: e.anneeCourante, classeId, matiereId: matiereId ?? '' }))) return NextResponse.json({ error: 'quiz_fermes' }, { status: 409 });
      espace = 'lms';
      lePublic = cohorteId ? { classes: [], cohortes: [cohorteId], personnes: [] } : { classes: [classeId], cohortes: [], personnes: [] };
    }
    const nature = corps.nature === 'sondage' || espace === 'mur' ? 'sondage' : 'quiz';
    const id = await e.base.transaction((tx) =>
      creerLeFormulaire(tx, { ...lecture.reglages, nature, espace, categorie, annee: e.anneeCourante, auteur: e.garde.adresse, matiereId, public: lePublic })
    );
    await tracer({ sujet: e.garde.adresse, role: e.garde.session.roles[0] ?? 'inconnu', genre: 'ecriture', objet: 'formulaire', objetId: id, detail: `« ${lecture.reglages.titre} » écrit (${nature}, ${espace}${categorie ? ` › ${categorie}` : ''})` });
    return NextResponse.json({ id }, { status: 201 });
  } catch (error) {
    logger.error('Formulaires : l’écriture a échoué', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}

/** Les heures à l'heure murale du centre : l'écran les lit telles quelles. */
function muraliser(fuseau: string) {
  const m = (iso: string | null) => (iso ? heureMuraleDuCentre(new Date(iso), fuseau) : null);
  return <T extends { ouvreLe: string | null; fermeLe: string | null }>(f: T): T => ({ ...f, ouvreLe: m(f.ouvreLe), fermeLe: m(f.fermeLe) });
}
