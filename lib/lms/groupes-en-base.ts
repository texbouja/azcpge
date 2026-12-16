import { eq } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type * as schema from '@/db/schema';
import { affectations, classes, inscriptions, matieres, personnes } from '@/db/schema';
import { cleDeLaMatiere } from '@/lib/sis/matieres-en-base';
import {
  type EnseignementDuCentre,
  type GroupesVoulus,
  type PersonneDuCentre,
  groupesDeLaPersonne,
  groupesTenus
} from '@/lib/lms/groupes';

type Base = PostgresJsDatabase<typeof schema>;

/**
 * **Les groupes que le SIS tient**, lus en base : toutes les classes de toutes
 * les années, toutes les matières à tous les niveaux.
 */
export async function lireLesGroupesTenus(base: Base): Promise<Set<string>> {
  const [lesClasses, lesMatieres] = await Promise.all([
    base
      .select({ annee: classes.annee, niveau: classes.niveau, adresseGroupe: classes.adresseGroupe })
      .from(classes),
    base.select({ cle: cleDeLaMatiere }).from(matieres)
  ]);

  const niveaux = [...new Set(lesClasses.map((c) => c.niveau))];

  return groupesTenus(
    lesClasses,
    lesMatieres.map((m) => m.cle),
    niveaux
  );
}

/** Ce que la base sait d'une personne, sous la forme que les règles lisent. */
export async function lirePersonneDuCentre(
  base: Base,
  personneId: string,
  fonction: string | null
): Promise<PersonneDuCentre> {
  const [lesInscriptions, lesEnseignements] = await Promise.all([
    base
      .select({ annee: classes.annee, niveau: classes.niveau, adresseGroupe: classes.adresseGroupe })
      .from(inscriptions)
      .innerJoin(classes, eq(classes.id, inscriptions.classeId))
      .where(eq(inscriptions.personneId, personneId)),
    base
      .select({ annee: affectations.annee, niveau: classes.niveau, matiereNomCourt: cleDeLaMatiere })
      .from(affectations)
      .innerJoin(classes, eq(classes.id, affectations.classeId))
      .innerJoin(matieres, eq(matieres.id, affectations.matiereId))
      .where(eq(affectations.personneId, personneId))
  ]);

  return {
    inscriptions: lesInscriptions,
    enseignements: lesEnseignements as EnseignementDuCentre[],
    fonction
  };
}

/** Les groupes dont une personne doit être cette année, par son identifiant. */
export async function groupesVoulusPour(
  base: Base,
  personneId: string,
  fonction: string | null,
  anneeCourante: string
): Promise<GroupesVoulus> {
  return groupesDeLaPersonne(await lirePersonneDuCentre(base, personneId, fonction), anneeCourante);
}

/** L'identifiant d'une personne par son adresse du centre, s'il en a une fiche. */
export async function personneParAdresse(base: Base, adresse: string): Promise<string | null> {
  const lignes = await base
    .select({ id: personnes.id })
    .from(personnes)
    .where(eq(personnes.email, adresse.trim().toLowerCase()))
    .limit(1);

  return lignes[0]?.id ?? null;
}
