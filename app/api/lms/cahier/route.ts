import { NextRequest, NextResponse } from 'next/server';
import { exigerEcran } from '@/lib/sis/garde';
import { acteurDe } from '@/lib/lms/acces';
import { personneParAdresse } from '@/lib/lms/groupes-en-base';
import { seancesDuCours } from '@/lib/lms/cahier';
import { compteDeLaFrise, echeanceParDefaut } from '@/lib/lms/cahier-regles';
import { heureMuraleDuCentre } from '@/lib/sis/horloge';
import { echec } from '@/lib/lms/reponses';

/**
 * GET /api/lms/cahier?classe=…&matiere=…[&annee=…] — **le cahier de textes
 * d'un cours** (chantier 0.25) : ses séances de cours et de TP, la plus
 * récente en tête, chacune avec son entrée.
 *
 * Le lisent le professeur du cours et qui tient l'une de ses séances (un
 * remplaçant), et la direction, en lecture seule (`consulter_tout`). Les
 * élèves ne le lisent pas (Sadik, 1ᵉʳ oct.). Hors de portée : 404.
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
    const moi = acteur.tout ? null : await personneParAdresse(acteur.base, acteur.adresse);
    const enseigne = acteur.enseignes.some((c) => c.classeId === classeId && c.matiereId === matiereId && c.annee === annee);
    const tient = !!moi && lesSeances.some((s) => s.tenantId === moi);
    if (!acteur.tout && !enseigne && !tient) return introuvable;

    return NextResponse.json({
      maintenant: acteur.maintenant,
      compte: compteDeLaFrise(lesSeances, acteur.maintenant.replace('T', ' ')),
      seances: lesSeances
        .map((s) => ({
          id: s.id,
          type: s.type,
          debut: s.debut,
          fin: s.fin,
          groupe: s.groupe,
          // Le professeur écrit les séances qu'il tient ; la direction, aucune.
          ecrire: !!moi && s.tenantId === moi,
          echeance: echeanceParDefaut(lesSeances, s),
          entree: s.entree && {
            mode: s.entree.mode,
            contenu: s.entree.contenu,
            travail: s.entree.travail,
            travailPour: s.entree.travailPour,
            modifieeLe: heureMuraleDuCentre(s.entree.modifieeLe ?? s.entree.creeLe, acteur.fuseau)
          }
        }))
        .reverse()
    });
  } catch (error) {
    return echec(error);
  }
}
