import { and, asc, eq, gte, inArray, lt } from 'drizzle-orm';
import { coursDeColleDuProfesseur } from '@/lib/lms/programme-de-colle';
import { alias } from 'drizzle-orm/pg-core';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type * as schema from '@/db/schema';
import { classes, cohortes, cohortesMembres, matieres, personnes, seances } from '@/db/schema';

type Base = PostgresJsDatabase<typeof schema>;

/**
 * **Mes colles, dans le LMS** (chantier 0.22, lot 6) — ce qu'on lit des
 * séances de colle : pour le colleur, sa semaine, groupe et élèves ; pour
 * l'élève, ses colles à venir. La colle **est** une séance (AGENTS.md) :
 * rien n'est recopié, tout se lit dans `seances` et les cohortes.
 *
 * La simulation de l'oral s'organise comme la colle (0.14) : elle paraît ici
 * aussi, sa nature dite.
 */
const NATURES = ['colle', 'simulation'];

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
  eleves: string[];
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
}

/** A-t-on des colles cette année, et de quel côté ? La section « Colles » de la barre en dépend. */
export async function colleEtEleve(base: Base, personneId: string, annee: string): Promise<{ colleur: boolean; eleve: boolean; programme: boolean }> {
  const [colleur] = await base
    .select({ id: seances.id })
    .from(seances)
    .where(and(eq(seances.colleurId, personneId), eq(seances.annee, annee), inArray(seances.type, NATURES)))
    .limit(1);
  const [eleve] = await base
    .select({ id: seances.id })
    .from(seances)
    .innerJoin(cohortesMembres, eq(cohortesMembres.cohorteId, seances.cohorteId))
    .where(and(eq(cohortesMembres.personneId, personneId), eq(seances.annee, annee), inArray(seances.type, NATURES)))
    .limit(1);
  // Le programme de la semaine (0.28) : au professeur d'une matière qui a des colles.
  const programme = (await coursDeColleDuProfesseur(base, personneId, annee)).length > 0;
  return { colleur: !!colleur, eleve: !!eleve, programme };
}

/** Les colles d'un colleur entre deux jours (`au` exclu), groupe et élèves nommés. */
export async function collesDuColleur(base: Base, personneId: string, du: string, au: string): Promise<ColleDuColleur[]> {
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
    .where(and(eq(seances.colleurId, personneId), inArray(seances.type, NATURES), gte(seances.debut, `${du}T00:00:00`), lt(seances.debut, `${au}T00:00:00`)))
    .orderBy(asc(seances.debut));

  const ids = [...new Set(lignes.map((l) => l.cohorteId).filter((x): x is string => !!x))];
  const membres = ids.length
    ? await base
        .select({ cohorteId: cohortesMembres.cohorteId, nom: personnes.nom, prenom: personnes.prenom })
        .from(cohortesMembres)
        .innerJoin(personnes, eq(personnes.id, cohortesMembres.personneId))
        .where(inArray(cohortesMembres.cohorteId, ids))
        .orderBy(asc(personnes.nom), asc(personnes.prenom))
    : [];

  return lignes.map(({ cohorteId, ...l }) => ({
    ...l,
    eleves: membres.filter((m) => m.cohorteId === cohorteId).map((m) => `${m.prenom} ${m.nom}`)
  }));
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
      groupe: cohortes.nom
    })
    .from(seances)
    .innerJoin(cohortesMembres, and(eq(cohortesMembres.cohorteId, seances.cohorteId), eq(cohortesMembres.personneId, personneId)))
    .leftJoin(cohortes, eq(cohortes.id, seances.cohorteId))
    .leftJoin(matieres, eq(matieres.id, seances.matiereId))
    .leftJoin(colleur, eq(colleur.id, seances.colleurId))
    .where(and(inArray(seances.type, NATURES), gte(seances.debut, `${du}T00:00:00`), lt(seances.debut, `${au}T00:00:00`)))
    .orderBy(asc(seances.debut));
  return lignes.map(({ colleurNom, colleurPrenom, ...l }) => ({ ...l, colleur: colleurNom ? `${colleurPrenom} ${colleurNom}` : null }));
}

