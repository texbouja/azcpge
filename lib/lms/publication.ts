import { and, eq, inArray, sql } from 'drizzle-orm';
import { depotsDeLaSeance } from '@/lib/lms/depot';
import { texteDeLaPlanche } from '@/lib/lms/enonces';
import { nomsInclus } from '@/lib/sis/inclusions';
import { collesPlanches, collesPublications } from '@/db/schema';
import type { Acteur } from '@/lib/lms/acces';
import { contexteDe } from '@/lib/lms/acces';
import { estEntiere, lesEvaluations, rapportAEnvoyer, type Rubrique } from '@/lib/lms/evaluation';
import { envoyerLeRapport } from '@/lib/lms/rapport';
import { LECTURE, lirePartages, modifier, tousLesNoeuds } from '@/lib/lms/fichiers';
import { cleDuProfesseur, dossierRacine, principaux } from '@/lib/lms/publications';
import { GROUPE_DIRECTION } from '@/lib/lms/groupes';
import type { Colle } from '@/lib/lms/planche';
import { CompositionRefusee } from '@/lib/sis/typst';
import { logger } from '@/lib/logger';

/**
 * **La publication des rapports d'une colle** (chantier 0.22.2, lot 4).
 *
 * - **publier** : le rapport se lit à l'écran de l'élève ; l'énoncé aussi si
 *   la case est cochée — et alors le rapport est complet, son PDF part ;
 * - **compléter** : le PDF de chaque rapport part, de l'adresse du colleur,
 *   et l'énoncé se montre. C'est le geste de fin de semaine, et c'est le
 *   colleur seul qui le fait : les PDF sont les siens.
 */
export async function publicationDe(acteur: Acteur, creneauId: string, semaine: string) {
  const [p] = await acteur.base
    .select({ publieLe: collesPublications.publieLe, enonceALEcran: collesPublications.enonceALEcran })
    .from(collesPublications)
    .where(and(eq(collesPublications.creneauId, creneauId), eq(collesPublications.semaine, semaine)))
    .limit(1);
  return p ?? null;
}

/** Publie ; la case ne se décoche pas : un énoncé montré l'a été. */
export async function publier(acteur: Acteur, creneauId: string, semaine: string, enonceALEcran: boolean): Promise<void> {
  await acteur.base
    .insert(collesPublications)
    .values({ creneauId, semaine, publiePar: acteur.adresse, enonceALEcran })
    .onConflictDoUpdate({
      target: [collesPublications.creneauId, collesPublications.semaine],
      set: { enonceALEcran: sql`${collesPublications.enonceALEcran} OR ${enonceALEcran}` }
    });
}

export interface Completion {
  envoyes: string[];
  echecs: Array<{ eleveId: string; raison: string }>;
}

/**
 * **Rend complets les rapports d'une colle** : publiés s'ils ne l'étaient pas,
 * l'énoncé déposé partagé à son élève, puis le PDF de chacun envoyé — un à
 * un, l'échec d'un envoi n'arrête pas les autres.
 */
export async function completer(acteur: Acteur, colle: Colle, grille: Rubrique[], creneauId: string, semaine: string): Promise<Completion> {
  await publier(acteur, creneauId, semaine, false);
  const evaluations = await lesEvaluations(acteur.base, creneauId, semaine, colle.seanceId);
  const aEnvoyer = evaluations.filter((e) => !e.absent && estEntiere(e.notes, grille) && rapportAEnvoyer(e));
  await partagerLesEnonces(acteur, colle, creneauId, semaine, aEnvoyer.map((e) => e.eleveId));
  const resultat: Completion = { envoyes: [], echecs: [] };
  for (const ev of aEnvoyer) {
    try {
      await envoyerLeRapport(acteur, colle, grille, ev, creneauId, semaine);
      resultat.envoyes.push(ev.eleveId);
    } catch (e) {
      const raison = e instanceof CompositionRefusee ? e.refus : e instanceof Error ? e.message : String(e);
      logger.warn('LMS : rapport de colle non envoyé', { eleveId: ev.eleveId, raison });
      resultat.echecs.push({ eleveId: ev.eleveId, raison });
    }
  }
  return resultat;
}

/**
 * **Les fichiers de son énoncé, partagés à l'élève**, en lecture : ils vivent
 * au dépôt de la séance (0.22.9), dans le Drive du centre, et l'élève ne lit
 * que ceux que **sa** planche inclut. Le partage se pose au moment où
 * l'énoncé se montre, jamais avant.
 */
async function partagerLesEnonces(acteur: Acteur, colle: Colle, creneauId: string, semaine: string, eleveIds: string[]): Promise<void> {
  if (!eleveIds.length || !acteur.lmsId) return;
  const [planches, depots] = await Promise.all([
    acteur.base
      .select({ eleveId: collesPlanches.eleveId, mode: collesPlanches.mode, source: collesPlanches.source })
      .from(collesPlanches)
      .where(and(eq(collesPlanches.creneauId, creneauId), eq(collesPlanches.semaine, semaine), inArray(collesPlanches.eleveId, eleveIds))),
    depotsDeLaSeance(acteur.base, creneauId, semaine)
  ]);
  if (!depots.length) return;
  const noeudDe = new Map(depots.map((d) => [d.nom, d.noeud]));
  const connus = new Set(noeudDe.keys());
  const ctx = contexteDe(acteur);
  const adresses = new Map(colle.eleves.filter((e) => e.email).map((e) => [e.id, (e.email as string).toLowerCase()]));
  const ids = await principaux(ctx.creds, [...adresses.values()]);
  // Par fichier, les élèves dont la planche l'inclut.
  const lecteurs = new Map<string, string[]>();
  for (const p of planches) {
    const principal = ids.get(adresses.get(p.eleveId) ?? '');
    if (!principal) continue;
    for (const nom of nomsInclus(texteDeLaPlanche(p), connus)) {
      const noeud = noeudDe.get(nom)!;
      lecteurs.set(noeud, [...(lecteurs.get(noeud) ?? []), principal]);
    }
  }
  if (!lecteurs.size) return;
  const actuels = await lirePartages(ctx.creds, ctx.lmsId, [...lecteurs.keys()]);
  const update: Record<string, { shareWith: Record<string, typeof LECTURE> }> = {};
  for (const [noeud, principaux_] of lecteurs) {
    update[noeud] = { shareWith: { ...(actuels.get(noeud) ?? {}), ...Object.fromEntries(principaux_.map((x) => [x, LECTURE])) } };
  }
  await modifier(ctx.creds, ctx.lmsId, update);
}

/**
 * **Le dossier des colles d'un colleur, lu par la direction** (lot 7) — ses
 * énoncés déposés y vivent (`Colles/<classe>/<semaine>`), et la direction les
 * lit dès la validation, à l'écran comme à l'impression (Sadik, 3 oct.). Le
 * partage se pose à chaque dépôt et à l'ouverture de l'évaluation : il ne
 * coûte rien, et un dépôt d'avant ce lot se rattrape seul.
 *
 * **Chaque dossier du sous-arbre le porte** (0.20.8) : Stalwart ne montre
 * d'un dossier partagé que ses enfants directs (`shared_documents`,
 * v0.16.24) — `Colles/MP1` paraissait, ses semaines non. Un dossier créé
 * ensuite recopie le partage de son parent.
 */
export async function partagerLesCollesALaDirection(acteur: Acteur, noeudsLus?: Awaited<ReturnType<typeof tousLesNoeuds>>): Promise<void> {
  if (!acteur.lmsId) return;
  const ctx = contexteDe(acteur);
  const racine = await dossierRacine(acteur.base, cleDuProfesseur(acteur.adresse));
  if (!racine) return;
  const noeuds = noeudsLus ?? (await tousLesNoeuds(ctx.creds, ctx.lmsId));
  const colles = noeuds.find((n) => n.parentId === racine && n.name === 'Colles');
  if (!colles) return;
  const direction = (await principaux(ctx.creds, [`${GROUPE_DIRECTION}@${ctx.domaine}`])).get(`${GROUPE_DIRECTION}@${ctx.domaine}`);
  if (!direction) return;
  await ouvrirLesColles(ctx.creds, ctx.lmsId, direction, colles.id, noeuds);
}

/** Le dossier `Colles` et ses dossiers, lus par la direction ; rend le nombre de dossiers ouverts. */
export async function ouvrirLesColles(
  creds: Parameters<typeof modifier>[0],
  lmsId: string,
  direction: string,
  colles: string,
  noeuds: Awaited<ReturnType<typeof tousLesNoeuds>>
): Promise<number> {
  const dossiers = [colles];
  for (let i = 0; i < dossiers.length; i++) for (const n of noeuds) if (n.parentId === dossiers[i] && !n.blobId) dossiers.push(n.id);
  const actuels = await lirePartages(creds, lmsId, dossiers);
  const update: Record<string, { shareWith: Record<string, typeof LECTURE> }> = {};
  for (const id of dossiers) {
    const sw = actuels.get(id) ?? {};
    if (!sw[direction]?.mayRead) update[id] = { shareWith: { ...sw, [direction]: LECTURE } };
  }
  if (Object.keys(update).length) await modifier(creds, lmsId, update);
  return Object.keys(update).length;
}
