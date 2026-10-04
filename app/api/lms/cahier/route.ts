import { NextRequest, NextResponse } from 'next/server';
import { exigerEcran } from '@/lib/sis/garde';
import { acteurDe } from '@/lib/lms/acces';
import { personneParAdresse } from '@/lib/lms/groupes-en-base';
import { seancesDuCours } from '@/lib/lms/cahier';
import { piecesDesSeances } from '@/lib/lms/cahier-pieces';
import { compteDeLaFrise, echeanceParDefaut } from '@/lib/lms/cahier-regles';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { heureMuraleDuCentre } from '@/lib/sis/horloge';
import { echec } from '@/lib/lms/reponses';

/**
 * GET /api/lms/cahier?classe=…&matiere=…[&annee=…] — **le cahier de textes
 * d'un cours** (chantier 0.25) : ses séances de cours et de TP, la plus
 * récente en tête, chacune avec son entrée.
 *
 * Le lisent le professeur du cours, et la direction, en lecture seule
 * (`consulter_tout`). Les élèves ne le lisent pas ; un remplacement n'y
 * change rien (Sadik, 1ᵉʳ oct.). Hors de portée : 404.
 */
export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'lms', 'consulter');
  if (!verdict.ok) return verdict.reponse;
  try {
    const acteur = await acteurDe(request, verdict.garde);
    if (!acteur) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
    const p = request.nextUrl.searchParams;
    const classeId = p.get('classe') ?? '';
    const matiereId = p.get('matiere') ?? '';
    const annee = p.get('annee') ?? acteur.anneeCourante;
    const introuvable = NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    if (!classeId || !matiereId) return introuvable;

    const lesSeances = await seancesDuCours(acteur.base, { classeId, matiereId, annee });
    const { miseEnService } = await lireLaConfiguration(acteur.base);
    const moi = acteur.tout ? null : await personneParAdresse(acteur.base, acteur.adresse);
    const enseigne = acteur.enseignes.some((c) => c.classeId === classeId && c.matiereId === matiereId && c.annee === annee);
    if (!acteur.tout && !enseigne) return introuvable;

    const pieces = await piecesDesSeances(acteur, lesSeances.filter((s) => s.entree).map((s) => s.id));

    return NextResponse.json({
      // Le compte des fichiers : le navigateur y lit les pièces, à son nom.
      lmsId: acteur.lmsId,
      maintenant: acteur.maintenant,
      compte: compteDeLaFrise(lesSeances, acteur.maintenant.replace('T', ' '), miseEnService),
      // Avant elle, aucune entrée ne manque : personne n'avait d'accès (0107).
      miseEnService,
      seances: lesSeances
        .map((s) => ({
          id: s.id,
          type: s.type,
          debut: s.debut,
          fin: s.fin,
          groupe: s.groupe,
          // Le professeur écrit les séances de son cours ; la direction, aucune.
          ecrire: !!moi && s.tenantId === moi,
          echeance: echeanceParDefaut(lesSeances, s),
          entree: s.entree && {
            mode: s.entree.mode,
            notions: s.entree.notions,
            travail: s.entree.travail,
            travailPour: s.entree.travailPour,
            modifieeLe: heureMuraleDuCentre(s.entree.modifieeLe ?? s.entree.creeLe, acteur.fuseau),
            pieces: pieces.get(s.id) ?? []
          }
        }))
        .reverse()
    });
  } catch (error) {
    return echec(error);
  }
}
