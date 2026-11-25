import { sansLesDispenses } from '@/lib/sis/dispenses';
import { and, asc, eq, gte, inArray, lt } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type * as schema from '@/db/schema';
import { classes, cohortes, cohortesMembres, collesCreneaux, collesLignes, collesPlanches, collesProgrammes, colloscopes, matieres, personnes, seances, type ModeDeCahier, type NotionDuCahier } from '@/db/schema';
import { leProgrammeDeLaSemaine, ligneDuProgramme } from '@/lib/lms/programme-de-colle';
import { lundiDe } from '@/lib/sis/colles-dates';
import { anneeScolaire } from '@/lib/sis/horloge';
import { creneauAffiche, type EnteteDePlanche } from '@/lib/sis/planche';
import { jourDecale } from '@/lib/sis/recurrence';

type Base = PostgresJsDatabase<typeof schema>;

/**
 * **La planche de colle** (chantier 0.22, lot 6) — une par créneau, semaine
 * **et élève**, écrite par le colleur du créneau, et lui seul. Les élèves
 * d'une colle passent en même temps, dans la même salle, la parole en
 * alternance : chacun a son sujet. Le programme de la semaine, lui, est celui
 * de la colle, commun au groupe (`colles_programmes`).
 *
 * Deux modes, exclusifs (0.22.9) : le **texte riche** (le JSON de l'éditeur,
 * tel qu'écrit) ou le **Markdown** (tel qu'écrit). Les fichiers vivent au
 * dépôt de la séance, commun aux planches (`lib/lms/depot.ts`), et une
 * planche les inclut par `![[nom]]`. Rien de présenté n'est stocké : la
 * composition se fait à la demande (lot 6, étape 4).
 */
export const MODES = ['riche', 'markdown'] as const;
export type ModeDePlanche = (typeof MODES)[number];

/** 200 Ko d'énoncés tapés : large pour une planche, borné pour la base. */
const SOURCE_MAX = 200_000;
const PROGRAMME_MAX = 2_000;
/** Un groupe de colle compte trois ou quatre élèves ; au-delà, l'envoi est fautif. */
const PLANCHES_MAX = 12;
const JOUR = /^\d{4}-\d{2}-\d{2}$/;

export interface PlancheLue {
  eleveId: string;
  mode: ModeDePlanche;
  /** Le texte du colleur : riche, le JSON de l'éditeur ; Markdown, le texte. */
  source: string | null;
}

/** Ce que le colleur envoie : le programme de la colle, et les planches changées. */
export interface EnvoiLu {
  creneauId: string;
  semaine: string;
  programme: string | null;
  planches: PlancheLue[];
}

export type LectureDEnvoi = { ok: true; envoi: EnvoiLu } | { ok: false; error: string; champ: string };
type LectureDePlanche = { ok: true; planche: PlancheLue } | { ok: false; error: string; champ: string };

const texte = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');

/** Ce qui se lit d'une planche envoyée, et ce qui se refuse. Pur. */
function lireLaPlanche(corps: Record<string, unknown>): LectureDePlanche {
  const eleveId = texte(corps.eleveId, 100).trim();
  if (!eleveId) return { ok: false, error: 'eleve_manquant', champ: 'eleveId' };
  const mode = corps.mode as ModeDePlanche;
  if (!MODES.includes(mode)) return { ok: false, error: 'mode_inconnu', champ: 'mode' };
  if (typeof corps.source === 'string' && corps.source.length > SOURCE_MAX) return { ok: false, error: 'planche_trop_longue', champ: 'source' };

  const source = texte(corps.source, SOURCE_MAX);
  if (mode === 'riche' && source) {
    try {
      JSON.parse(source);
    } catch {
      return { ok: false, error: 'planche_illisible', champ: 'source' };
    }
  }
  return { ok: true, planche: { eleveId, mode, source: source || null } };
}

/** L'envoi entier : créneau, semaine (un lundi), programme, planches (un élève une fois). Pur. */
export function lireLEnvoi(corps: Record<string, unknown>): LectureDEnvoi {
  const creneauId = texte(corps.creneauId, 100).trim();
  if (!creneauId) return { ok: false, error: 'creneau_manquant', champ: 'creneauId' };
  const semaine = texte(corps.semaine, 10);
  if (!JOUR.test(semaine) || lundiDe(semaine) !== semaine) return { ok: false, error: 'semaine_invalide', champ: 'semaine' };
  const programme = texte(corps.programme, PROGRAMME_MAX).trim() || null;
  const brutes = Array.isArray(corps.planches) ? corps.planches : [];
  if (brutes.length > PLANCHES_MAX) return { ok: false, error: 'trop_de_planches', champ: 'planches' };
  const planches: PlancheLue[] = [];
  for (const b of brutes) {
    const lu = lireLaPlanche((b ?? {}) as Record<string, unknown>);
    if (!lu.ok) return lu;
    if (planches.some((p) => p.eleveId === lu.planche.eleveId)) return { ok: false, error: 'eleve_en_double', champ: 'planches' };
    planches.push(lu.planche);
  }
  return { ok: true, envoi: { creneauId, semaine, programme, planches } };
}

/**
 * Le créneau, son colleur et sa classe — ou rien. Un créneau des
 * simulations (0.33) est d'un niveau, pas d'une classe : la sienne se lit
 * alors à chaque séance, et `classe` dit le niveau.
 */
export async function leCreneau(base: Base, creneauId: string) {
  const [c] = await base
    .select({ colleurId: collesCreneaux.colleurId, classe: classes.nom, classeId: classes.id, niveau: colloscopes.niveau })
    .from(collesCreneaux)
    .innerJoin(collesLignes, eq(collesLignes.id, collesCreneaux.ligneId))
    .innerJoin(colloscopes, eq(colloscopes.id, collesLignes.colloscopeId))
    .leftJoin(classes, eq(classes.id, colloscopes.classeId))
    .where(eq(collesCreneaux.id, creneauId))
    .limit(1);
  if (!c) return null;
  return { colleurId: c.colleurId, classe: c.classe ?? `Simulations ${c.niveau ?? ''}`.trim(), classeId: c.classeId };
}

/**
 * **Les colleurs des séances d'un créneau** — une semaine, ou toutes. Une
 * colle reprogrammée pour une semaine peut changer de colleur (0.03.3,
 * lot C3) : c'est alors lui, et non celui du créneau, qui la tient.
 */
export async function colleursDesSeances(base: Base, creneauId: string, semaine?: string): Promise<Array<string | null>> {
  const lignes = await base
    .select({ colleurId: seances.colleurId })
    .from(seances)
    .where(
      and(
        eq(seances.creneauColleId, creneauId),
        ...(semaine ? [gte(seances.debut, `${semaine}T00:00:00`), lt(seances.debut, `${jourDecale(semaine, 7)}T00:00:00`)] : [])
      )
    );
  return lignes.map((l) => l.colleurId);
}

/**
 * **La colle de ce créneau cette semaine-là** : la séance (matière, colleur,
 * salle, groupe) et ses élèves, avec leur identifiant. Rien n'est recopié
 * dans la planche : tout se relit ici. Nul sans séance (semaine sautée).
 */
export async function laColle(base: Base, creneauId: string, semaine: string) {
  const lues = await base
    .select({
      seanceId: seances.id,
      appelLe: seances.appelLe,
      debut: seances.debut,
      fin: seances.fin,
      salle: seances.salle,
      classe: classes.nom,
      matiere: matieres.nom,
      matiereId: seances.matiereId,
      groupe: cohortes.nom,
      cohorteId: seances.cohorteId,
      colleurId: seances.colleurId,
      colleurNom: personnes.nom,
      colleurPrenom: personnes.prenom
    })
    .from(seances)
    .innerJoin(classes, eq(classes.id, seances.classeId))
    .leftJoin(matieres, eq(matieres.id, seances.matiereId))
    .leftJoin(cohortes, eq(cohortes.id, seances.cohorteId))
    .leftJoin(personnes, eq(personnes.id, seances.colleurId))
    .where(and(eq(seances.creneauColleId, creneauId), gte(seances.debut, `${semaine}T00:00:00`), lt(seances.debut, `${jourDecale(semaine, 7)}T00:00:00`)))
    .orderBy(asc(seances.debut), asc(classes.nom));
  const s = lues[0];
  if (!s) return null;
  // **Un rattrapage de plusieurs classes est une colle** (0.22.16, lot 4) : ses séances sœurs — même
  // créneau, même heure, une par classe ou par groupe — se lisent ensemble ; ses élèves sont ceux de toutes.
  const soeurs = lues.filter((x) => x.debut === s.debut);
  const cohortesIds = [...new Set(soeurs.map((x) => x.cohorteId).filter((x): x is string => !!x))];
  const membres = cohortesIds.length
    ? [
        ...new Map(
          (
            await base
              .select({ id: personnes.id, nom: personnes.nom, prenom: personnes.prenom, email: personnes.email })
              .from(cohortesMembres)
              .innerJoin(personnes, eq(personnes.id, cohortesMembres.personneId))
              .where(inArray(cohortesMembres.cohorteId, cohortesIds))
              .orderBy(asc(personnes.nom), asc(personnes.prenom))
          ).map((e) => [e.id, e])
        ).values()
      ]
    : [];
  // Un élève dispensé de la matière (0.04.12 : épreuves écrites et orales) n'est pas de la colle :
  // ni fiche attendue, ni rapport, même resté dans un groupe.
  const eleves = (await sansLesDispenses(base, anneeScolaire(semaine), s.matiereId, membres.map((e) => ({ ...e, personneId: e.id })))).map(
    ({ personneId: _p, ...e }) => e
  );
  return {
    /** La séance de la colle : son appel dit qui était absent. */
    seanceId: s.seanceId,
    /** L'appel est fait quand chaque séance sœur l'est. */
    appelFait: soeurs.every((x) => x.appelLe !== null),
    /** L'heure murale du début : l'évaluation s'ouvre à partir d'elle. */
    debut: s.debut,
    fin: s.fin,
    matiereId: s.matiereId,
    matiere: s.matiere ?? '—',
    colleur: [s.colleurPrenom, s.colleurNom].filter(Boolean).join(' ') || '—',
    /** Le colleur de la séance : ses réglages (les énoncés, 11 nov. 2026) se lisent par lui. */
    colleurId: s.colleurId,
    classe: [...new Set(soeurs.map((x) => x.classe))].join(', '),
    creneau: creneauAffiche(s.debut, s.fin),
    salle: s.salle,
    groupe: [...new Set(soeurs.map((x) => x.groupe).filter(Boolean))].join(', ') || null,
    eleves: eleves.map((e) => ({ id: e.id, nom: `${e.prenom} ${e.nom}`, email: e.email })),
    annee: anneeScolaire(semaine)
  };
}

export type Colle = NonNullable<Awaited<ReturnType<typeof laColle>>>;

/** L'en-tête de la planche d'un élève de la colle — ou rien, s'il n'en est pas. Pur. */
export function enteteDeLEleve(colle: Colle, eleveId: string, programme: string | null): EnteteDePlanche | null {
  const eleve = colle.eleves.find((e) => e.id === eleveId);
  if (!eleve) return null;
  const { eleves: _eleves, debut: _debut, fin: _fin, matiereId: _matiereId, seanceId: _seanceId, appelFait: _appelFait, colleurId: _colleurId, ...reste } = colle;
  return { ...reste, eleve: eleve.nom, programme };
}

/** Le programme d'une colle, tel que la planche le montre : notions et détail. */
export interface ProgrammeDeLaPlanche {
  notions: NotionDuCahier[];
  mode: ModeDeCahier;
  details: string;
}

/**
 * **Le programme de la colle** (0.28) : celui que le professeur de la
 * matière a posé pour la semaine. À défaut, celui que le colleur avait écrit
 * sur le créneau avant 0.28 — les semaines passées —, comme un titre.
 */
export async function leProgrammeDeLaColle(base: Base, creneauId: string, semaine: string): Promise<ProgrammeDeLaPlanche | null> {
  const [c] = await base
    .select({ classeId: colloscopes.classeId, matiereId: collesCreneaux.matiereId })
    .from(collesCreneaux)
    .innerJoin(collesLignes, eq(collesLignes.id, collesCreneaux.ligneId))
    .innerJoin(colloscopes, eq(colloscopes.id, collesLignes.colloscopeId))
    .where(eq(collesCreneaux.id, creneauId))
    .limit(1);
  // Une simulation (0.33) n'a pas de classe au créneau : pas de programme de la semaine.
  const posee = c?.matiereId && c.classeId ? await leProgrammeDeLaSemaine(base, c.classeId, c.matiereId, semaine) : null;
  if (posee) return { notions: posee.notions, mode: posee.mode as ModeDeCahier, details: posee.details };
  const [ancien] = await base
    .select({ programme: collesProgrammes.programme })
    .from(collesProgrammes)
    .where(and(eq(collesProgrammes.creneauId, creneauId), eq(collesProgrammes.semaine, semaine)));
  return ancien ? { notions: [{ texte: ancien.programme }], mode: 'markdown', details: '' } : null;
}

/**
 * Les planches de la colle (une par élève qui en a une) et son programme :
 * la structure pour l'écran, la ligne pour l'en-tête des PDF.
 */
export async function lesPlanches(base: Base, creneauId: string, semaine: string) {
  const [planches, programmeLu] = await Promise.all([
    base.select().from(collesPlanches).where(and(eq(collesPlanches.creneauId, creneauId), eq(collesPlanches.semaine, semaine))),
    leProgrammeDeLaColle(base, creneauId, semaine)
  ]);
  return { planches, programmeLu, programme: programmeLu ? ligneDuProgramme(programmeLu.notions) : null };
}

type Planche = typeof collesPlanches.$inferSelect;

/** Écrit la planche d'un élève. */
export async function ecrireLaPlanche(base: Base, creneauId: string, semaine: string, p: PlancheLue, avant: Planche | undefined, auteur: string): Promise<void> {
  const valeurs = { mode: p.mode, source: p.source, auteur };
  if (avant) {
    await base.update(collesPlanches).set({ ...valeurs, modifieLe: new Date() }).where(eq(collesPlanches.id, avant.id));
  } else {
    await base.insert(collesPlanches).values({ id: crypto.randomUUID(), creneauId, semaine, eleveId: p.eleveId, ...valeurs });
  }
}
