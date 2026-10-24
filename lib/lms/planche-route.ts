import { NextRequest, NextResponse } from 'next/server';
import { exigerEcran } from '@/lib/sis/garde';
import { personneParAdresse } from '@/lib/lms/groupes-en-base';
import { acteurDe } from '@/lib/lms/acces';
import { and, eq } from 'drizzle-orm';
import { collesClotures } from '@/db/schema';
import { colleursDesSeances, laColle, leCreneau } from '@/lib/lms/planche';
import { etatDeLEvaluation, laGrille } from '@/lib/lms/evaluation';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { heureMuraleDuCentre } from '@/lib/sis/horloge';

/**
 * **Le colleur de la colle, et lui seul** (0.22, lot 6) : pour tout autre, la
 * planche n'existe pas (404). Commun à l'écriture et à l'aperçu. Une semaine
 * donnée, c'est le colleur de sa séance — un remplaçant, si la colle a été
 * reprogrammée (0.03.3, lot C3) — et, sans séance, celui du créneau. Sans
 * semaine, l'un ou l'autre.
 */
export async function colleurDuCreneau(request: NextRequest, creneauId: string, semaine?: string) {
  const verdict = await exigerEcran(request, 'lms', 'consulter');
  if (!verdict.ok) return { reponse: verdict.reponse } as const;
  const acteur = await acteurDe(request, verdict.garde);
  if (!acteur) return { reponse: NextResponse.json({ error: 'Non authentifié' }, { status: 401 }) } as const;
  const [personneId, creneau] = await Promise.all([personneParAdresse(acteur.base, acteur.adresse), leCreneau(acteur.base, creneauId)]);
  const desSeances = personneId && creneau ? await colleursDesSeances(acteur.base, creneauId, semaine) : [];
  const tient = semaine ? (desSeances.length ? desSeances[0] : creneau?.colleurId) === personneId : creneau?.colleurId === personneId || desSeances.includes(personneId);
  if (!personneId || !creneau || !tient) {
    return { reponse: NextResponse.json({ error: 'Introuvable' }, { status: 404 }) } as const;
  }
  return { acteur, creneau, garde: verdict.garde } as const;
}

/**
 * **La colle, sa grille et l'état de son évaluation** (0.22, lots 7 et 7.1),
 * pour son colleur seul : commun à l'évaluation et à sa clôture.
 */
export async function laColleEvaluee(request: NextRequest, creneauId: string, semaine: string) {
  const c = await colleurDuCreneau(request, creneauId, semaine);
  if ('reponse' in c) return { reponse: c.reponse } as const;
  const colle = await laColle(c.acteur.base, creneauId, semaine);
  if (!colle) return { reponse: NextResponse.json({ error: 'Introuvable' }, { status: 404 }) } as const;
  const [grille, { fuseau }, [cloture]] = await Promise.all([
    laGrille(c.acteur.base, colle.matiereId, colle.annee),
    lireLaConfiguration(c.acteur.base),
    c.acteur.base
      .select({ closeLe: collesClotures.closeLe })
      .from(collesClotures)
      .where(and(eq(collesClotures.creneauId, creneauId), eq(collesClotures.semaine, semaine)))
      .limit(1)
  ]);
  const etat = etatDeLEvaluation(colle.debut, colle.fin, heureMuraleDuCentre(new Date(), fuseau), !!cloture);
  return { ...c, colle, grille, etat, closeLe: cloture?.closeLe ?? null } as const;
}
