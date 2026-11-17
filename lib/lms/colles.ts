import { and, asc, eq, gte, inArray, lt, sql } from 'drizzle-orm';
import { lundiDe } from '@/lib/sis/colles-dates';
import { coursDeColleDuProfesseur } from '@/lib/lms/programme-de-colle';
import { alias } from 'drizzle-orm/pg-core';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type * as schema from '@/db/schema';
import { classes, cohortes, cohortesMembres, collesClotures, collesCreneaux, collesEvaluations, collesLignes, collesPlanches, collesProgrammesSemaine, colloscopes, matieres, personnes, seances, type NotionDuCahier } from '@/db/schema';

type Base = PostgresJsDatabase<typeof schema>;

/**
 * **Mes colles, dans le LMS** (chantier 0.22, lot 6) — ce qu'on lit des
 * séances de colle : pour le colleur, sa semaine, groupe et élèves ; pour
 * l'élève, ses colles à venir. La colle **est** une séance (AGENTS.md) :
 * rien n'est recopié, tout se lit dans `seances` et les cohortes.
 *
 * La simulation de l'oral s'organise comme la colle (0.14) : elle paraît ici
 * aussi, sa nature dite. Le colleur la tient dans *Mes simulations* (0.33),
 * à part de ses colles ; l'élève les voit ensemble.
 */
export const NATURES = ['colle', 'simulation'];

export interface ColleDuColleur {
  id: string;
  /** Le créneau du colloscope : la planche s'y attache, semaine par semaine. */
  creneauId: string | null;
  nature: string;
  debut: string;
  fin: string;
  classe: string;
  matiere: string | null;
  salle: string | null;
  groupe: string | null;
  /** Ses élèves : leur carte s'ouvre d'un clic sur leur nom (0.04.10). */
  eleves: Array<{ id: string; nom: string }>;
  /** Où en est la colle (0.22.5) : des données, que la liste montre à côté de ses gestes. */
  planches: number;
  evaluees: number;
  close: boolean;
}

export interface ColleDeLEleve {
  id: string;
  nature: string;
  debut: string;
  fin: string;
  matiere: string | null;
  salle: string | null;
  colleur: string | null;
  groupe: string | null;
  /** Le programme de la semaine pour cette matière (0.28), s'il est publié. */
  programme: { notions: NotionDuCahier[]; mode: string; details: string } | null;
}

/**
 * A-t-on des colles cette année, et de quel côté ? La section « Colles » de
 * la barre en dépend. `simulations` : le professeur en tient (0.33) — une
 * séance, ou un créneau à son nom dans un calendrier des simulations de
 * l'année, même sans élève encore programmé.
 */
export async function colleEtEleve(base: Base, personneId: string, annee: string): Promise<{ colleur: boolean; eleve: boolean; programme: boolean; simulations: boolean }> {
  const tenues = await base
    .selectDistinct({ type: seances.type })
    .from(seances)
    .where(and(eq(seances.colleurId, personneId), eq(seances.annee, annee), inArray(seances.type, NATURES)));
  const colleur = tenues.length > 0;
  const [eleve] = await base
    .select({ id: seances.id })
    .from(seances)
    .innerJoin(cohortesMembres, eq(cohortesMembres.cohorteId, seances.cohorteId))
    .where(and(eq(cohortesMembres.personneId, personneId), eq(seances.annee, annee), inArray(seances.type, NATURES)))
    .limit(1);
  // Le programme de la semaine (0.28) : au professeur d'une matière qui a des colles.
  const programme = (await coursDeColleDuProfesseur(base, personneId, annee)).length > 0;
  const [creneau] = tenues.some((x) => x.type === 'simulation')
    ? [{ id: 'seance' }]
    : await base
        .select({ id: collesCreneaux.id })
        .from(collesCreneaux)
        .innerJoin(collesLignes, eq(collesLignes.id, collesCreneaux.ligneId))
        .innerJoin(colloscopes, eq(colloscopes.id, collesLignes.colloscopeId))
        .where(and(eq(collesCreneaux.colleurId, personneId), eq(colloscopes.annee, annee), eq(colloscopes.nature, 'simulation')))
        .limit(1);
  return { colleur, eleve: !!eleve, programme, simulations: !!creneau };
}

/** Les colles d'un colleur entre deux jours (`au` exclu), groupe et élèves nommés ; `natures` : lesquelles (0.33). */
export async function collesDuColleur(base: Base, personneId: string, du: string, au: string, natures: string[] = NATURES): Promise<ColleDuColleur[]> {
  const lignes = await base
    .select({
      id: seances.id,
      creneauId: seances.creneauColleId,
      nature: seances.type,
      debut: seances.debut,
      fin: seances.fin,
      classe: classes.nom,
      matiere: matieres.nomCourt,
      salle: seances.salle,
      groupe: cohortes.nom,
      cohorteId: seances.cohorteId
    })
    .from(seances)
    .innerJoin(classes, eq(classes.id, seances.classeId))
    .leftJoin(matieres, eq(matieres.id, seances.matiereId))
    .leftJoin(cohortes, eq(cohortes.id, seances.cohorteId))
    .where(and(eq(seances.colleurId, personneId), inArray(seances.type, natures), gte(seances.debut, `${du}T00:00:00`), lt(seances.debut, `${au}T00:00:00`)))
    .orderBy(asc(seances.debut));

  const ids = [...new Set(lignes.map((l) => l.cohorteId).filter((x): x is string => !!x))];
  const membres = ids.length
    ? await base
        .select({ cohorteId: cohortesMembres.cohorteId, id: personnes.id, nom: personnes.nom, prenom: personnes.prenom })
        .from(cohortesMembres)
        .innerJoin(personnes, eq(personnes.id, cohortesMembres.personneId))
        .where(inArray(cohortesMembres.cohorteId, ids))
        .orderBy(asc(personnes.nom), asc(personnes.prenom))
    : [];

  // Où en est chaque colle : ses planches, ses évaluations, sa clôture —
  // par créneau et par semaine, comme elles s'enregistrent.
  const creneaux = [...new Set(lignes.map((l) => l.creneauId).filter((x): x is string => !!x))];
  const dans = (t: typeof collesPlanches | typeof collesEvaluations | typeof collesClotures) =>
    and(inArray(t.creneauId, creneaux), gte(t.semaine, lundiDe(du)), lt(t.semaine, au));
  const [planches, evaluees, closes] = creneaux.length
    ? await Promise.all([
        base.select({ creneauId: collesPlanches.creneauId, semaine: collesPlanches.semaine, n: sql<number>`count(*)::int` }).from(collesPlanches).where(dans(collesPlanches)).groupBy(collesPlanches.creneauId, collesPlanches.semaine),
        base.select({ creneauId: collesEvaluations.creneauId, semaine: collesEvaluations.semaine, n: sql<number>`count(*)::int` }).from(collesEvaluations).where(dans(collesEvaluations)).groupBy(collesEvaluations.creneauId, collesEvaluations.semaine),
        base.select({ creneauId: collesClotures.creneauId, semaine: collesClotures.semaine }).from(collesClotures).where(dans(collesClotures))
      ])
    : [[], [], []];
  const de = (l: { creneauId: string | null; debut: string }) => (x: { creneauId: string; semaine: string }) =>
    x.creneauId === l.creneauId && x.semaine === lundiDe(l.debut.slice(0, 10));

  const cartes = lignes.map(({ cohorteId, ...l }) => ({
    ...l,
    eleves: membres.filter((m) => m.cohorteId === cohorteId).map((m) => ({ id: m.id, nom: `${m.prenom} ${m.nom}` })),
    planches: planches.find(de(l))?.n ?? 0,
    evaluees: evaluees.find(de(l))?.n ?? 0,
    close: closes.some(de(l))
  }));
  // **Une colle, une carte** (0.22.16, lot 4) : un rattrapage de plusieurs classes a une séance par classe,
  // sur un même créneau, à la même heure ; ses classes, ses groupes, ses élèves se réunissent.
  const reunies: typeof cartes = [];
  for (const c of cartes) {
    const meme = c.creneauId ? reunies.find((r) => r.creneauId === c.creneauId && r.debut === c.debut) : undefined;
    if (!meme) {
      reunies.push({ ...c });
      continue;
    }
    meme.classe = [...new Set([...meme.classe.split(', '), c.classe])].join(', ');
    meme.groupe = [...new Set([meme.groupe, c.groupe].filter(Boolean))].join(', ') || null;
    meme.eleves = [...meme.eleves, ...c.eleves.filter((e) => !meme.eleves.some((x) => x.id === e.id))];
  }
  return reunies;
}

/** Les colles d'un élève entre deux jours (`au` exclu), colleur nommé. */
export async function collesDeLEleve(base: Base, personneId: string, du: string, au: string): Promise<ColleDeLEleve[]> {
  const colleur = alias(personnes, 'colleur');
  const lignes = await base
    .select({
      id: seances.id,
      nature: seances.type,
      debut: seances.debut,
      fin: seances.fin,
      matiere: matieres.nomCourt,
      salle: seances.salle,
      colleurNom: colleur.nom,
      colleurPrenom: colleur.prenom,
      groupe: cohortes.nom,
      classeId: seances.classeId,
      matiereId: seances.matiereId
    })
    .from(seances)
    .innerJoin(cohortesMembres, and(eq(cohortesMembres.cohorteId, seances.cohorteId), eq(cohortesMembres.personneId, personneId)))
    .leftJoin(cohortes, eq(cohortes.id, seances.cohorteId))
    .leftJoin(matieres, eq(matieres.id, seances.matiereId))
    .leftJoin(colleur, eq(colleur.id, seances.colleurId))
    .where(and(inArray(seances.type, NATURES), gte(seances.debut, `${du}T00:00:00`), lt(seances.debut, `${au}T00:00:00`)))
    .orderBy(asc(seances.debut));
  // Le programme de chaque colle : celui de sa classe, sa matière et sa semaine (0.28).
  const classesVues = [...new Set(lignes.map((l) => l.classeId))];
  const programmes = classesVues.length
    ? await base
        .select()
        .from(collesProgrammesSemaine)
        .where(and(inArray(collesProgrammesSemaine.classeId, classesVues), gte(collesProgrammesSemaine.semaine, lundiDe(du)), lt(collesProgrammesSemaine.semaine, au)))
    : [];
  const programmeDe = (l: { classeId: string; matiereId: string | null; debut: string }) => {
    const p = programmes.find((x) => x.classeId === l.classeId && x.matiereId === l.matiereId && x.semaine === lundiDe(l.debut.slice(0, 10)));
    return p ? { notions: p.notions, mode: p.mode, details: p.details } : null;
  };
  return lignes.map(({ colleurNom, colleurPrenom, classeId, matiereId, ...l }) => ({
    ...l,
    colleur: colleurNom ? `${colleurPrenom} ${colleurNom}` : null,
    programme: programmeDe({ classeId, matiereId, debut: l.debut })
  }));
}

