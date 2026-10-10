import { asc, eq, inArray } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type * as schema from '@/db/schema';
import { affectations, classes, inscriptions, lmsCategories, matieres } from '@/db/schema';
import { GROUPE_PROFS, groupeMatiereNiveau } from '@/lib/lms/groupes';

type Base = PostgresJsDatabase<typeof schema>;

/**
 * **Les cours qu'un compte voit dans le LMS.**
 *
 * Le cours est l'affectation du SIS — une classe d'une année, et une matière
 * (plan 0.20, § 2). Rien ne se crée ici : un cours apparaît avec
 * l'affectation, et la portée se calcule côté serveur, jamais sur parole.
 *
 * - qui **enseigne** voit ses cours, toutes années ;
 * - qui **étudie** voit les cours de chacune de ses classes, toutes années —
 *   il revient à sa MPSI depuis la MP ;
 * - qui **voit tout** (direction, administration) voit tous les cours.
 */
export interface Cours {
  annee: string;
  classeId: string;
  classe: string;
  niveau: string;
  matiereId: string;
  /** Le nom court — celui qu'on lit dans une barre latérale. */
  matiere: string;
  /** L'ordre de la matière dans le centre : il donne aussi sa couleur (0.20.2). */
  rang: number;
  /** Un cours de la classe de démonstration (0.16). */
  demonstration?: boolean;
}

export interface EspaceCommun {
  /** Le nom du groupe qui le partage — `maths-mpsi`, `profs`. */
  id: string;
  matiere: string | null;
  niveau: string | null;
}

/** Dédoublonne et range : l'année la plus récente d'abord, puis classe, puis matière. */
export function rangerLesCours(cours: Cours[]): Cours[] {
  const uniques = new Map(cours.map((c) => [`${c.annee}|${c.classeId}|${c.matiereId}`, c]));

  return [...uniques.values()].sort(
    (a, b) =>
      b.annee.localeCompare(a.annee) ||
      a.classe.localeCompare(b.classe, 'fr') ||
      a.matiere.localeCompare(b.matiere, 'fr')
  );
}

/** Les espaces communs d'un professeur : ses matières à leurs niveaux, et tous les professeurs. */
export function espacesDuProfesseur(coursDeLAnnee: Cours[]): EspaceCommun[] {
  // **La démonstration n'a pas d'espace commun** (0.16) : ceux du centre
  // portent le travail des vrais professeurs.
  coursDeLAnnee = coursDeLAnnee.filter((c) => !c.demonstration);
  if (coursDeLAnnee.length === 0) return [];

  const parGroupe = new Map<string, EspaceCommun>();
  for (const c of coursDeLAnnee) {
    const id = groupeMatiereNiveau(c.matiere, c.niveau);
    parGroupe.set(id, { id, matiere: c.matiere, niveau: c.niveau });
  }

  return [
    ...[...parGroupe.values()].sort((a, b) => a.id.localeCompare(b.id)),
    { id: GROUPE_PROFS, matiere: null, niveau: null }
  ];
}

const colonnesDuCours = {
  annee: affectations.annee,
  classeId: classes.id,
  classe: classes.nom,
  niveau: classes.niveau,
  matiereId: matieres.id,
  matiere: matieres.nomCourt,
  rang: matieres.rang,
  demonstration: classes.demonstration
};

/** Tous les cours du centre, toutes années. */
export async function tousLesCours(base: Base): Promise<Cours[]> {
  const lignes = await base
    .select(colonnesDuCours)
    .from(affectations)
    .innerJoin(classes, eq(classes.id, affectations.classeId))
    .innerJoin(matieres, eq(matieres.id, affectations.matiereId))
    // La démonstration (0.16) n'est pas un cours du centre.
    .where(eq(classes.demonstration, false));

  return rangerLesCours(lignes);
}

/** Les cours qu'une personne enseigne, toutes années. */
export async function coursEnseignes(base: Base, personneId: string): Promise<Cours[]> {
  const lignes = await base
    .select(colonnesDuCours)
    .from(affectations)
    .innerJoin(classes, eq(classes.id, affectations.classeId))
    .innerJoin(matieres, eq(matieres.id, affectations.matiereId))
    .where(eq(affectations.personneId, personneId));

  return rangerLesCours(lignes);
}

/** Les cours des classes où une personne a été inscrite, toutes années. */
export async function coursEtudies(base: Base, personneId: string): Promise<Cours[]> {
  const sesClasses = await base
    .select({ classeId: inscriptions.classeId, annee: inscriptions.annee })
    .from(inscriptions)
    .where(eq(inscriptions.personneId, personneId));

  if (sesClasses.length === 0) return [];

  const lignes = await base
    .select(colonnesDuCours)
    .from(affectations)
    .innerJoin(classes, eq(classes.id, affectations.classeId))
    .innerJoin(matieres, eq(matieres.id, affectations.matiereId))
    .where(inArray(affectations.classeId, sesClasses.map((c) => c.classeId)));

  // Une classe ne se voit que l'année où l'on y était inscrit.
  const inscrit = new Set(sesClasses.map((c) => `${c.annee}|${c.classeId}`));
  return rangerLesCours(lignes.filter((c) => inscrit.has(`${c.annee}|${c.classeId}`)));
}

/** Un cours précis est-il dans la liste ? — la seule question qu'une route se pose. */
export function coursDans(cours: Cours[], classeId: string, matiereId: string): Cours | undefined {
  return cours.find((c) => c.classeId === classeId && c.matiereId === matiereId);
}

export interface Categorie {
  id: string;
  nom: string;
  abrege: string | null;
  couleur: string | null;
}

export async function lireLesCategories(base: Base): Promise<Categorie[]> {
  return base
    .select({ id: lmsCategories.id, nom: lmsCategories.nom, abrege: lmsCategories.abrege, couleur: lmsCategories.couleur, nature: lmsCategories.nature })
    .from(lmsCategories)
    .orderBy(asc(lmsCategories.rang));
}

