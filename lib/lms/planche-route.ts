import { NextRequest, NextResponse } from 'next/server';
import { exigerEcran } from '@/lib/sis/garde';
import { personneParAdresse } from '@/lib/lms/groupes-en-base';
import { acteurDe } from '@/lib/lms/acces';
import { and, eq } from 'drizzle-orm';
import { collesClotures } from '@/db/schema';
import { colleursDesSeances, laColle, leCreneau } from '@/lib/lms/planche';
import { etatDeLEvaluation } from '@/lib/lms/evaluation';
import { laGrilleDeLaColle } from '@/lib/sis/grilles-de-colle';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { heureMuraleDuCentre } from '@/lib/sis/horloge';

/**
 * **Le colleur de la colle, et lui seul** (0.22, lot 6) : pour tout autre, la
 * planche n'existe pas (404). Commun à l'écriture et à l'aperçu. Une semaine
 * donnée, c'est le colleur de sa séance — un remplaçant, si la colle a été
 * reprogrammée (0.03.3, lot C3) — et, sans séance, celui du créneau. Sans
 * semaine, l'un ou l'autre.
 */
/** La direction tient toute colle pour la corriger (0.22.18) : elle l'ouvre, la rouvre, la reclôt. */
const DE_LA_DIRECTION = new Set(['superStaff', 'admin']);

export async function colleurDuCreneau(request: NextRequest, creneauId: string, semaine?: string, q: { direction?: boolean } = {}) {
  const verdict = await exigerEcran(request, 'lms', 'consulter');
  if (!verdict.ok) return { reponse: verdict.reponse } as const;
  const acteur = await acteurDe(request, verdict.garde);
  if (!acteur) return { reponse: NextResponse.json({ error: 'Non authentifié' }, { status: 401 }) } as const;
  const [personneId, creneau] = await Promise.all([personneParAdresse(acteur.base, acteur.adresse), leCreneau(acteur.base, creneauId)]);
  const desSeances = personneId && creneau ? await colleursDesSeances(acteur.base, creneauId, semaine) : [];
  const tient = semaine ? (desSeances.length ? desSeances[0] : creneau?.colleurId) === personneId : creneau?.colleurId === personneId || desSeances.includes(personneId);
  const direction = !!q.direction && verdict.garde.session.roles.some((r) => DE_LA_DIRECTION.has(r));
  if (!creneau || !((personneId && tient) || direction)) {
    return { reponse: NextResponse.json({ error: 'Introuvable' }, { status: 404 }) } as const;
  }
  /** `parLaDirection` : elle agit sur la colle d'un autre. */
  return { acteur, creneau, garde: verdict.garde, parLaDirection: !(personneId && tient) } as const;
}

/**
 * **La colle, sa grille et l'état de son évaluation** (0.22, lots 7 et 7.1 ; 0.22.12),
 * pour son colleur, et pour la direction (0.22.18) : commun à l'évaluation,
 * à sa clôture et à sa réouverture.
 */
export async function laColleEvaluee(request: NextRequest, creneauId: string, semaine: string) {
  const c = await colleurDuCreneau(request, creneauId, semaine, { direction: true });
  if ('reponse' in c) return { reponse: c.reponse } as const;
  const colle = await laColle(c.acteur.base, creneauId, semaine);
  if (!colle) return { reponse: NextResponse.json({ error: 'Introuvable' }, { status: 404 }) } as const;
  const [grilles, { fuseau, miseEnService }, [cloture]] = await Promise.all([
    laGrilleDeLaColle(c.acteur.base, { creneauId, semaine, matiereId: colle.matiereId, annee: colle.annee }),
    lireLaConfiguration(c.acteur.base),
    c.acteur.base
      .select({ closeLe: collesClotures.closeLe })
      .from(collesClotures)
      .where(and(eq(collesClotures.creneauId, creneauId), eq(collesClotures.semaine, semaine)))
      .limit(1)
  ]);
  const etat = etatDeLEvaluation(colle.debut, colle.fin, heureMuraleDuCentre(new Date(), fuseau), !!cloture);
  // `grille` : les rubriques de la grille de la colle ; `grilles`, celles de sa matière, et si la sienne est posée (0.22.12).
  // Avant la mise en service, aucun appel ne se faisait : la reclôture ne l'attend pas (0.22.18).
  const avantLaMiseEnService = !!miseEnService && colle.debut.slice(0, 10) < miseEnService;
  return { ...c, colle, grille: grilles.grille?.rubriques ?? [], grilleDeLaColle: grilles, etat, closeLe: cloture?.closeLe ?? null, avantLaMiseEnService } as const;
}
