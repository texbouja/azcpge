/**
 * POST /api/formulaires/import — **importer des formulaires** (chantier
 * 0.68.3) : `{ espace, categorie | classeId + matiereId | cohorteId,
 * formulaires: [...] }`, chacun au format `azcpge.formulaire` (voir
 * `lib/formulaires/import.ts`), déjà extrait de son fichier ou de son
 * archive par l'écran.
 *
 * Les gardes de la création (`POST /api/formulaires`) : qui écrit cet espace ;
 * un cours ou une activité ouverts aux quiz. Au Mur, le public est celui du
 * dernier formulaire de la catégorie. Chaque formulaire se lit à part : les
 * fautifs sont refusés avec leurs erreurs, les autres naissent en brouillon.
 */
import { NextRequest, NextResponse } from 'next/server';
import { and, desc, eq } from 'drizzle-orm';
import { formulaires } from '@/db/schema';
import { acteurDe } from '@/lib/lms/acces';
import { entrer, lireLesReglages } from '@/lib/formulaires/route';
import { CATEGORIES_DU_MUR, ecritAuMur, poseUnQuiz } from '@/lib/formulaires/acces';
import { ouvertAuxQuiz } from '@/lib/lms/quiz-cours';
import { creerLeFormulaire, publicDe, type PublicDuFormulaire } from '@/lib/formulaires/en-base';
import { FORMULAIRES_MAX, lireUnFormulaire } from '@/lib/formulaires/import';
import { tracer } from '@/lib/sis/trace';
import { logger } from '@/lib/logger';

export async function POST(request: NextRequest) {
  const e = await entrer(request);
  if (!e.ok) return e.reponse;
  const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const lus = Array.isArray(corps.formulaires) ? corps.formulaires : null;
  if (!lus || !lus.length || lus.length > FORMULAIRES_MAX) return NextResponse.json({ error: 'formulaires_manquants', max: FORMULAIRES_MAX }, { status: 400 });
  try {
    let espace: 'mur' | 'lms';
    let categorie: string | null = null;
    let matiereId: string | null = null;
    let lePublic: PublicDuFormulaire;
    if (corps.espace === 'mur') {
      if (!ecritAuMur(e.garde)) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
      if (!(CATEGORIES_DU_MUR as readonly string[]).includes(String(corps.categorie))) return NextResponse.json({ error: 'categorie_inconnue' }, { status: 400 });
      espace = 'mur';
      categorie = String(corps.categorie);
      // Le public du dernier formulaire de la catégorie : on le corrige dans le brouillon s'il le faut.
      const [dernier] = await e.base
        .select({ id: formulaires.id })
        .from(formulaires)
        .where(and(eq(formulaires.espace, 'mur'), eq(formulaires.categorie, categorie), eq(formulaires.annee, e.anneeCourante)))
        .orderBy(desc(formulaires.creeLe))
        .limit(1);
      lePublic = dernier ? await publicDe(e.base, dernier.id) : { classes: [], cohortes: [], personnes: [] };
      if (!lePublic.classes.length && !lePublic.personnes.length) return NextResponse.json({ error: 'public_manquant' }, { status: 409 });
    } else {
      const acteur = await acteurDe(request, e.garde);
      if (!acteur) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
      const cohorteId = typeof corps.cohorteId === 'string' ? corps.cohorteId : '';
      const classeId = typeof corps.classeId === 'string' ? corps.classeId : '';
      matiereId = typeof corps.matiereId === 'string' && corps.matiereId ? corps.matiereId : null;
      const ou = cohorteId ? { cohorteId } : { classeId, matiereId: matiereId ?? '' };
      if (!poseUnQuiz(acteur, ou)) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
      if (!(await ouvertAuxQuiz(e.base, cohorteId ? { cohorteId } : { annee: e.anneeCourante, classeId, matiereId: matiereId ?? '' }))) return NextResponse.json({ error: 'quiz_fermes' }, { status: 409 });
      espace = 'lms';
      lePublic = cohorteId ? { classes: [], cohortes: [cohorteId], personnes: [] } : { classes: [classeId], cohortes: [], personnes: [] };
    }
    const attendue = espace === 'mur' ? 'sondage' : 'quiz';

    const crees: Array<{ index: number; id: string; titre: string }> = [];
    const refuses: Array<{ index: number; titre: string | null; erreurs: string[] }> = [];
    for (const [index, element] of lus.entries()) {
      const { brut, enveloppe } = (element && typeof element === 'object' ? element : {}) as { brut?: unknown; enveloppe?: boolean };
      const titreBrut = brut && typeof brut === 'object' && typeof (brut as { titre?: unknown }).titre === 'string' ? ((brut as { titre: string }).titre) : null;
      const lu = lireUnFormulaire(brut, enveloppe === true);
      if (!lu.ok) {
        refuses.push({ index, titre: titreBrut, erreurs: lu.erreurs });
        continue;
      }
      if (lu.formulaire.nature !== attendue) {
        refuses.push({ index, titre: titreBrut, erreurs: [`nature : ici, un « ${attendue} »`] });
        continue;
      }
      // La lecture des réglages de l'éditeur : les heures murales en instants, la définition vérifiée.
      const reglages = lireLesReglages(lu.formulaire.corps as unknown as Record<string, unknown>, e.fuseau);
      if (!reglages.ok) {
        refuses.push({ index, titre: titreBrut, erreurs: [`${reglages.champs.join(', ')} : ${reglages.error}${reglages.detail ? ` (${reglages.detail})` : ''}`] });
        continue;
      }
      const id = await e.base.transaction((tx) =>
        creerLeFormulaire(tx, { ...reglages.reglages, nature: attendue, espace, categorie, annee: e.anneeCourante, auteur: e.garde.adresse, matiereId, public: lePublic })
      );
      crees.push({ index, id, titre: reglages.reglages.titre });
      await tracer({ sujet: e.garde.adresse, role: e.garde.session.roles[0] ?? 'inconnu', genre: 'ecriture', objet: 'formulaire', objetId: id, detail: `« ${reglages.reglages.titre} » importé (${attendue}, ${espace}${categorie ? ` › ${categorie}` : ''})` });
    }
    return NextResponse.json({ crees, refuses }, { status: crees.length ? 201 : 400 });
  } catch (error) {
    logger.error('Formulaires : l’import a échoué', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
