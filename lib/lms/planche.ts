import { and, asc, eq, gte, lt } from 'drizzle-orm';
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
 * Trois contenus par planche, **cumulés** (0.22.8) : le **texte riche** (le
 * JSON de l'éditeur, tel qu'écrit), le **Markdown** (tel qu'écrit), un
 * **fichier** déposé (PDF, image), rangé dans le dossier du colleur. Chaque
 * onglet garde le sien, aucun ne se convertit en l'autre ; `mode` ne dit que
 * l'onglet laissé ouvert. Rien de présenté n'est stocké : la composition se
 * fait à la demande (lot 6, étape 4).
 */
export const MODES = ['fichier', 'riche', 'markdown'] as const;
export type ModeDePlanche = (typeof MODES)[number];

/** 200 Ko d'énoncés tapés : large pour une planche, borné pour la base. */
const SOURCE_MAX = 200_000;
const PROGRAMME_MAX = 2_000;
/** Un groupe de colle compte trois ou quatre élèves ; au-delà, l'envoi est fautif. */
const PLANCHES_MAX = 12;
const JOUR = /^\d{4}-\d{2}-\d{2}$/;

export interface PlancheLue {
  eleveId: string;
  /** L'onglet laissé ouvert. */
  mode: ModeDePlanche;
  /** Le texte riche : le JSON de l'éditeur. */
  riche: string | null;
  markdown: string | null;
  /** Un fichier neuf à ranger : son blob, déjà téléversé par le colleur. */
  fichier: { blobId: string; nom: string; type: string } | null;
  /** Le fichier joint retiré, sans fichier neuf : la planche n'en a plus. */
  retirer?: boolean;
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
  for (const champ of ['riche', 'markdown'] as const) {
    if (typeof corps[champ] === 'string' && (corps[champ] as string).length > SOURCE_MAX) return { ok: false, error: 'planche_trop_longue', champ };
  }

  const f = (corps.fichier ?? null) as Record<string, unknown> | null;
  const fichier = f
    ? { blobId: texte(f.blobId, 200), nom: texte(f.nom, 200).replace(/[/\\]/g, '-').trim(), type: texte(f.type, 100) || 'application/octet-stream' }
    : null;
  if (fichier && (!fichier.blobId || !fichier.nom)) return { ok: false, error: 'fichier_invalide', champ: 'fichier' };
  if (fichier && !/^(application\/pdf|image\/(png|jpeg|webp|gif))$/.test(fichier.type)) return { ok: false, error: 'fichier_non_pris', champ: 'fichier' };

  const riche = texte(corps.riche, SOURCE_MAX);
  if (riche) {
    try {
      JSON.parse(riche);
    } catch {
      return { ok: false, error: 'planche_illisible', champ: 'riche' };
    }
  }
  const markdown = texte(corps.markdown, SOURCE_MAX);
  return {
    ok: true,
    planche: { eleveId, mode, riche: riche || null, markdown: markdown || null, fichier, ...(!fichier && corps.retirer === true ? { retirer: true } : {}) }
  };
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

/** Le créneau, son colleur et sa classe — ou rien. */
export async function leCreneau(base: Base, creneauId: string) {
  const [c] = await base
    .select({ colleurId: collesCreneaux.colleurId, classe: classes.nom, classeId: classes.id })
    .from(collesCreneaux)
    .innerJoin(collesLignes, eq(collesLignes.id, collesCreneaux.ligneId))
    .innerJoin(colloscopes, eq(colloscopes.id, collesLignes.colloscopeId))
    .innerJoin(classes, eq(classes.id, colloscopes.classeId))
    .where(eq(collesCreneaux.id, creneauId))
    .limit(1);
  return c ?? null;
}

/**
 * **La colle de ce créneau cette semaine-là** : la séance (matière, colleur,
 * salle, groupe) et ses élèves, avec leur identifiant. Rien n'est recopié
 * dans la planche : tout se relit ici. Nul sans séance (semaine sautée).
 */
export async function laColle(base: Base, creneauId: string, semaine: string) {
  const [s] = await base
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
      colleurNom: personnes.nom,
      colleurPrenom: personnes.prenom
    })
    .from(seances)
    .innerJoin(classes, eq(classes.id, seances.classeId))
    .leftJoin(matieres, eq(matieres.id, seances.matiereId))
    .leftJoin(cohortes, eq(cohortes.id, seances.cohorteId))
    .leftJoin(personnes, eq(personnes.id, seances.colleurId))
    .where(and(eq(seances.creneauColleId, creneauId), gte(seances.debut, `${semaine}T00:00:00`), lt(seances.debut, `${jourDecale(semaine, 7)}T00:00:00`)))
    .orderBy(asc(seances.debut))
    .limit(1);
  if (!s) return null;
  const eleves = s.cohorteId
    ? await base
        .select({ id: personnes.id, nom: personnes.nom, prenom: personnes.prenom, email: personnes.email })
        .from(cohortesMembres)
        .innerJoin(personnes, eq(personnes.id, cohortesMembres.personneId))
        .where(eq(cohortesMembres.cohorteId, s.cohorteId))
        .orderBy(asc(personnes.nom), asc(personnes.prenom))
    : [];
  return {
    /** La séance de la colle : son appel dit qui était absent. */
    seanceId: s.seanceId,
    appelFait: s.appelLe !== null,
    /** L'heure murale du début : l'évaluation s'ouvre à partir d'elle. */
    debut: s.debut,
    fin: s.fin,
    matiereId: s.matiereId,
    matiere: s.matiere ?? '—',
    colleur: [s.colleurPrenom, s.colleurNom].filter(Boolean).join(' ') || '—',
    classe: s.classe,
    creneau: creneauAffiche(s.debut, s.fin),
    salle: s.salle,
    groupe: s.groupe,
    eleves: eleves.map((e) => ({ id: e.id, nom: `${e.prenom} ${e.nom}`, email: e.email })),
    annee: anneeScolaire(semaine)
  };
}

export type Colle = NonNullable<Awaited<ReturnType<typeof laColle>>>;

/** L'en-tête de la planche d'un élève de la colle — ou rien, s'il n'en est pas. Pur. */
export function enteteDeLEleve(colle: Colle, eleveId: string, programme: string | null): EnteteDePlanche | null {
  const eleve = colle.eleves.find((e) => e.id === eleveId);
  if (!eleve) return null;
  const { eleves: _eleves, debut: _debut, fin: _fin, matiereId: _matiereId, seanceId: _seanceId, appelFait: _appelFait, ...reste } = colle;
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
  const posee = c?.matiereId ? await leProgrammeDeLaSemaine(base, c.classeId, c.matiereId, semaine) : null;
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

/** Écrit la planche d'un élève ; un fichier rangé passe par `fichierRange` (son nœud et son nom). */
export async function ecrireLaPlanche(
  base: Base,
  creneauId: string,
  semaine: string,
  p: PlancheLue,
  avant: Planche | undefined,
  auteur: string,
  fichierRange: { noeud: string; nom: string } | null
): Promise<void> {
  // Le fichier reste tant qu'il n'est ni remplacé ni retiré, quel que soit l'onglet (0.22.8).
  const garderLeFichier = !fichierRange && !p.retirer;
  const valeurs = {
    mode: p.mode,
    riche: p.riche,
    markdown: p.markdown,
    // L'ancienne colonne ne porte plus rien : les trois contenus ont les leurs.
    source: null,
    fichier: fichierRange?.noeud ?? (garderLeFichier ? avant?.fichier ?? null : null),
    fichierNom: fichierRange?.nom ?? (garderLeFichier ? avant?.fichierNom ?? null : null),
    auteur
  };
  if (avant) {
    await base.update(collesPlanches).set({ ...valeurs, modifieLe: new Date() }).where(eq(collesPlanches.id, avant.id));
  } else {
    await base.insert(collesPlanches).values({ id: crypto.randomUUID(), creneauId, semaine, eleveId: p.eleveId, ...valeurs });
  }
}
