import { and, eq, inArray } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { collesReprogrammations, groupesDeColle, personnes } from '@/db/schema';
import { bilanDeColle, colleAServi, collesDeLaClasse, integrerLeColloscope, porteeDuGeste, reprogrammationsDe, type ColleNommee, type ColloscopeLu } from '@/lib/sis/colloscope-en-base';
import { avisDeReprogrammation } from '@/lib/sis/colloscope-avis';
import { jourDeLaColle, lundiDe } from '@/lib/sis/colles-dates';
import type { PorteeDeColle, Reprogrammation } from '@/lib/sis/colles-seances';
import { jourDecale } from '@/lib/sis/recurrence';
import { expedierCourrier } from '@/lib/sis/courrier';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';
import { logger } from '@/lib/logger';

/**
 * **Reprogrammer une colle sur une période** (chantier 0.03.9, lot 1) — la
 * reprogrammation d'une semaine (0.03.3, lot C3), écrite pour chaque semaine
 * de la période où le créneau a sa colle : l'onglet *Semaine* du colloscope
 * en fait une, l'emploi du temps autant qu'il faut. Le colloscope reste ce
 * qu'il est ; *Colloscope*, *Mes colles*, les évaluations suivent.
 *
 * Une semaine passée, ou dont la colle a servi, ne change pas : elle se dit
 * dans le bilan. L'intégration se fait une fois, sur la période.
 */
type Base = ReturnType<typeof baseSis>;

export type Cible = Omit<Reprogrammation, 'creneauId' | 'semaine'>;
export type IssueDeLaSemaine = 'faite' | 'passee' | 'servie' | 'pas_de_colle';

export interface SemaineReprogrammee {
  semaine: string;
  issue: IssueDeLaSemaine;
  avant?: ColleNommee;
  apres?: ColleNommee;
}

/** Les lundis de `du` à `au`, compris. Pur. */
export function lundisDe(du: string, au: string): string[] {
  const l: string[] = [];
  for (let s = lundiDe(du); s <= au && l.length < 60; s = jourDecale(s, 7)) l.push(s);
  return l;
}

/** La portée d'une période : celle du geste sur sa première semaine, jusqu'au dimanche de sa dernière. */
function porteeDeLaPeriode(maintenant: string, semaines: string[]): PorteeDeColle {
  const premiere = porteeDuGeste(maintenant, semaines[0]);
  return semaines.length === 1 ? premiere : { ...premiere, au: jourDecale(semaines[semaines.length - 1], 6) };
}

export async function reprogrammerSurLaPeriode(
  base: Base,
  q: { colloscope: ColloscopeLu; annee: string; creneauId: string; du: string; au: string; cible: Cible | null; par: string; maintenant: string; apercu?: boolean }
) {
  const semaines = lundisDe(q.du, q.au);
  if (!semaines.length) return { semaines: [] as SemaineReprogrammee[], bilan: null };
  const periode = { debut: semaines[0], fin: jourDecale(semaines[semaines.length - 1], 6) };
  const colles = (await collesDeLaClasse(base, q.colloscope, q.annee, periode)).semaine.filter((c) => c.creneauId === q.creneauId);

  const issues: SemaineReprogrammee[] = [];
  for (const semaine of semaines) {
    const avant = colles.find((c) => lundiDe(c.jour) === semaine);
    if (!avant) {
      issues.push({ semaine, issue: 'pas_de_colle' });
      continue;
    }
    const nouveau = q.cible && !q.cible.annulee ? `${jourDeLaColle(semaine, q.cible.jour as number)} ${q.cible.debut}:00` : null;
    if (avant.debut < q.maintenant || (nouveau && nouveau < q.maintenant)) issues.push({ semaine, issue: 'passee', avant });
    else if (await colleAServi(base, q.creneauId, semaine)) issues.push({ semaine, issue: 'servie', avant });
    else issues.push({ semaine, issue: 'faite', avant });
  }
  const faites = issues.filter((s) => s.issue === 'faite').map((s) => s.semaine);
  if (!faites.length) return { semaines: issues, bilan: null };

  const portee = porteeDeLaPeriode(q.maintenant, faites);
  const autres = (await reprogrammationsDe(base, [q.creneauId])).filter((r) => !faites.includes(r.semaine));
  const reprogrammations = q.cible ? [...autres, ...faites.map((semaine) => ({ creneauId: q.creneauId, semaine, ...q.cible! }))] : autres;

  if (q.apercu) {
    const essai = await integrerLeColloscope(base, q.colloscope, q.annee, true, { portee, apercu: true, reprogrammations });
    return { semaines: issues, bilan: bilanDeColle(q.colloscope.classe, essai, portee) };
  }

  const cle = and(eq(collesReprogrammations.creneauId, q.creneauId), inArray(collesReprogrammations.semaine, faites));
  if (q.cible) {
    const ligne = { ...q.cible, modifieLe: new Date(), modifiePar: q.par };
    for (const semaine of faites)
      await base
        .insert(collesReprogrammations)
        .values({ creneauId: q.creneauId, semaine, ...ligne })
        .onConflictDoUpdate({ target: [collesReprogrammations.creneauId, collesReprogrammations.semaine], set: ligne });
  } else {
    await base.delete(collesReprogrammations).where(cle);
  }
  const r = await integrerLeColloscope(base, q.colloscope, q.annee, true, { portee });
  const apres = (await collesDeLaClasse(base, q.colloscope, q.annee, periode)).semaine.filter((c) => c.creneauId === q.creneauId);
  for (const s of issues) if (s.issue === 'faite') s.apres = apres.find((c) => lundiDe(c.jour) === s.semaine);
  return { semaines: issues, bilan: r };
}

/**
 * **Prévenir** les colleurs, l'ancien et le nouveau, et les groupes des
 * semaines changées : eux seuls, d'un seul avis pour la période. Rend leur
 * nombre, `null` si l'avis n'est pas parti.
 */
export async function prevenirDeLaPeriode(
  base: Base,
  creds: StalwartCredentials | null,
  c: { classeId: string; annee: string; colloscope: string; semaines: SemaineReprogrammee[]; par: string }
): Promise<number | null> {
  const faites = c.semaines.filter((s): s is SemaineReprogrammee & { avant: ColleNommee } => s.issue === 'faite' && !!s.avant);
  if (!faites.length) return 0;
  if (!creds) return null;
  const colleurIds = [...new Set(faites.flatMap((s) => [s.avant.colleurId, s.apres?.colleurId]).filter((id): id is string => !!id))];
  const groupes = [...new Set(faites.map((s) => s.avant.groupeColle))];
  const [colleurs, eleves] = await Promise.all([
    colleurIds.length ? base.select({ email: personnes.email }).from(personnes).where(inArray(personnes.id, colleurIds)) : Promise.resolve([]),
    base
      .selectDistinct({ email: personnes.email })
      .from(groupesDeColle)
      .innerJoin(personnes, eq(personnes.id, groupesDeColle.personneId))
      .where(and(eq(groupesDeColle.classeId, c.classeId), eq(groupesDeColle.annee, c.annee), inArray(groupesDeColle.groupe, groupes)))
  ]);
  const prevenus = [...new Set([...colleurs, ...eleves].map((p) => p.email).filter(Boolean))];
  const colle = (x: ColleNommee) => ({ jour: x.jour, debut: x.debut.slice(11, 16), salle: x.salle, colleur: x.colleur });
  const avis = avisDeReprogrammation({
    classe: c.colloscope,
    matiere: faites[0].avant.matiere,
    groupe: groupes.join(', '),
    semaines: faites.map((s) => ({ avant: colle(s.avant), apres: s.apres && s.apres.etat !== 'annulee' ? colle(s.apres) : null }))
  });
  try {
    await expedierCourrier(creds, { destinataire: c.par, copiesCachees: prevenus, sujet: avis.sujet, corps: avis.corps, lien: '/sis/ma-semaine' });
    return prevenus.length;
  } catch (error) {
    logger.warn('SIS : l’avis de la colle reprogrammée n’est pas parti', { error: error instanceof Error ? error.message : 'inconnu' });
    return null;
  }
}
