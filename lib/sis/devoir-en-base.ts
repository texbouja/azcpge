import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type * as schema from '@/db/schema';
import { affectations, devoirs, matieres, notes, periodesClasses, personnes, inscriptions, seances } from '@/db/schema';
import type { FaceJugee } from '@/lib/sis/devoir-corps';

type Base = PostgresJsDatabase<typeof schema>;
type Transaction = Parameters<Parameters<Base['transaction']>[0]>[0];

/**
 * **Ce que l'agenda a besoin de savoir d'un devoir, et ce qu'il lui fait.**
 *
 * La décision est ailleurs — `lib/sis/devoir.ts`, pure et éprouvée. Ici, on ne
 * fait que lire ce qu'elle demande et écrire ce qu'elle autorise.
 */

/** Le devoir attaché à une période, s'il y en a un. */
export async function devoirDeLaPeriode(base: Base | Transaction, periodeId: string) {
  const [d] = await base.select().from(devoirs).where(eq(devoirs.periodeId, periodeId)).limit(1);
  return d ?? null;
}

/**
 * **Combien de notes chaque classe du devoir porte**, aujourd'hui.
 *
 * Une note est attachée à une **personne**, pas à une classe : c'est son
 * inscription qui dit où elle est. Compter par classe demande donc la
 * jointure, et c'est bien ce qu'il faut — la règle 10 refuse de retirer *la
 * classe qui porte des notes*, pas le devoir entier.
 */
export async function notesParClasse(
  base: Base | Transaction,
  devoirId: string
): Promise<Record<string, number>> {
  const lignes = await base
    .select({ classeId: inscriptions.classeId, combien: sql<number>`count(*)::int` })
    .from(notes)
    .innerJoin(inscriptions, eq(inscriptions.personneId, notes.personneId))
    .where(eq(notes.devoirId, devoirId))
    .groupBy(inscriptions.classeId);

  return Object.fromEntries(lignes.map((l) => [l.classeId, l.combien]));
}

/** Les classes que vise une période, dans l'ordre où la base les rend. */
export async function classesDeLaPeriode(base: Base | Transaction, periodeId: string): Promise<string[]> {
  const lignes = await base
    .select({ classeId: periodesClasses.classeId })
    .from(periodesClasses)
    .where(eq(periodesClasses.periodeId, periodeId));

  return lignes.map((l) => l.classeId);
}

/**
 * **Publier le devoir : poser son entrée, ou la corriger.**
 *
 * C'est un **acte**, appelé depuis la carte de l'événement et de là seulement
 * (règle 6). L'agenda accepte des événements incomplets — un DS se programme
 * des semaines à l'avance ; c'est la publication qui exige ce qu'il faut, et
 * qui le refuse bruyamment quand il manque.
 */
export async function publierLeDevoir(
  tx: Transaction,
  entree: { periodeId: string; parId: string | null }
): Promise<'ne' | 'deja'> {
  const existant = await devoirDeLaPeriode(tx, entree.periodeId);
  if (existant) return 'deja';

  // **L'entrée naît nue.** Sa matière est sur la période ; son coefficient
  // vaut un jusqu'à ce que l'écran des devoirs en décide ; son barème attend
  // les notes. Rien ici n'est à redire au moment de publier.
  await tx.insert(devoirs).values({
    id: crypto.randomUUID(),
    periodeId: entree.periodeId,
    creePar: entree.parId
  });

  return 'ne';
}

/** Ce que l'écran des devoirs décide : le poids, et le barème une fois su. */
export async function jugerLeDevoir(
  tx: Transaction | Base,
  devoirId: string,
  face: FaceJugee
): Promise<void> {
  await tx
    .update(devoirs)
    .set({
      bareme: face.bareme,
      coefficient: face.coefficient,
      noteMin20: face.noteMin20,
      noteMax20: face.noteMax20
    })
    .where(eq(devoirs.id, devoirId));
}

/** Dépublier : l'entrée s'en va. La matrice a déjà tranché sur les notes. */
export async function retirerLeDevoir(tx: Transaction, periodeId: string): Promise<boolean> {
  const existant = await devoirDeLaPeriode(tx, periodeId);
  if (!existant) return false;

  await tx.delete(devoirs).where(eq(devoirs.id, existant.id));
  return true;
}

/**
 * **L'entrée ne survit pas à un événement qui cesse d'être un devoir.**
 *
 * C'est le seul cas où la correction d'une période touche encore à l'entrée :
 * elle ne la crée jamais — cela se publie —, mais elle ne la laisse pas
 * parler d'un atelier. La matrice a déjà refusé le cas où elle portait des
 * notes.
 */
export async function accorderLaNature(
  tx: Transaction,
  entree: { periodeId: string; nature: string }
): Promise<boolean> {
  if (entree.nature === 'devoir') return false;
  return retirerLeDevoir(tx, entree.periodeId);
}

/** Les devoirs attachés à un lot de périodes — pour ne pas requêter en boucle. */
export async function devoirsDesPeriodes(base: Base, periodeIds: string[]) {
  if (periodeIds.length === 0) return [];

  return base.select().from(devoirs).where(inArray(devoirs.periodeId, periodeIds));
}

/**
 * La matière existe-t-elle ?
 *
 * **Le contrôle est ici et pas dans la lecture du corps** : celle-ci est pure,
 * et le rester lui permet d'être éprouvée sans base. Mais laisser la clé
 * étrangère faire le travail donnait un 503 « base injoignable » là où il
 * fallait un refus nommé.
 */
export async function matiereConnue(base: Base, matiereId: string): Promise<boolean> {
  const [m] = await base.select({ id: matieres.id }).from(matieres).where(eq(matieres.id, matiereId)).limit(1);
  return !!m;
}

/**
 * **Qui peut avoir corrigé une copie de cette épreuve — la liste fermée de la
 * règle 26.**
 *
 * Les professeurs responsables de **la matière du devoir** dans **les classes
 * qu'il vise** — tous, et la même liste pour chaque copie.
 *
 * **Elle ne se restreint pas à la classe de l'élève**, et c'est le point à ne
 * pas redéduire : les copies s'anonymisent et se brassent avant correction.
 * L'anonymat se traite hors de l'application, mais il continue de commander
 * la logique — le professeur de MP1 corrige des copies de MP2, et proposer
 * son seul collègue de MP2 sur ces lignes-là rendrait la saisie impossible.
 *
 * C'est l'affectation qui répond, jamais une liste tenue à part : dire deux
 * fois qui enseigne quoi, c'est accepter que les deux se contredisent. Le
 * transfert d'une classe (règle 22) déplace donc le correcteur possible du
 * même mouvement.
 */
export async function correcteursPossibles(
  base: Base,
  entree: { matiereId: string; annee: string; classeIds: string[] }
) {
  if (entree.classeIds.length === 0) return [];

  return base
    .selectDistinct({
      personneId: personnes.id,
      nom: personnes.nom,
      prenom: personnes.prenom,
      email: personnes.email
    })
    .from(affectations)
    .innerJoin(personnes, eq(personnes.id, affectations.personneId))
    .where(
      and(
        eq(affectations.matiereId, entree.matiereId),
        eq(affectations.annee, entree.annee),
        inArray(affectations.classeId, entree.classeIds)
      )
    )
    .orderBy(asc(personnes.nom), asc(personnes.prenom));
}

/**
 * **L'appel d'une séance de devoir descend dans les notes** (règle 33).
 *
 * L'absence à un DS se constate à l'appel, et nulle part ailleurs : la case à
 * cocher de la feuille écrivait une absence **hors du sous-système des
 * absences** — invisible aux justifications, au bilan et aux parents. Une
 * seule plume, donc, et c'est l'appel.
 *
 * **Il ne recouvre jamais une copie notée.** Un élève qui porte déjà une note
 * a composé : le marquer absent effacerait une correction. L'écart se
 * **rapporte** plutôt qu'il ne se tranche — c'est à un humain de dire lequel
 * des deux s'est trompé.
 *
 * Rend les personnes dont la copie notée contredit l'appel.
 */
export async function reporterLAppelSurLesNotes(
  tx: Transaction,
  { seanceId, absents, ecraser = false }: { seanceId: string; absents: string[]; /** Confirmé à l'écran : la note d'un absent s'efface (28 nov.). */ ecraser?: boolean }
): Promise<string[]> {
  const [seance] = await tx
    .select({ periodeId: seances.periodeId, classeId: seances.classeId, annee: seances.annee })
    .from(seances)
    .where(eq(seances.id, seanceId))
    .limit(1);

  if (!seance?.periodeId) return [];

  const devoir = await devoirDeLaPeriode(tx, seance.periodeId);
  if (!devoir) return [];

  const posees = await tx
    .select({ personneId: notes.personneId, valeur: notes.valeur })
    .from(notes)
    .where(eq(notes.devoirId, devoir.id));

  const notees = new Set(posees.filter((n) => n.valeur !== null).map((n) => n.personneId));
  const existantes = new Set(posees.map((n) => n.personneId));

  /** Les élèves de **cette** classe : l'appel d'une salle ne parle que d'elle. */
  const siens = (
    await tx
      .select({ personneId: inscriptions.personneId })
      .from(inscriptions)
      .where(and(eq(inscriptions.classeId, seance.classeId), eq(inscriptions.annee, seance.annee)))
  ).map((i) => i.personneId);

  const vises = new Set(absents.filter((id) => siens.includes(id)));
  const contredits: string[] = [];

  for (const personneId of siens) {
    if (vises.has(personneId)) {
      // Une note posée ne cède à l'appel que confirmée, et jamais sur une épreuve rendue : là, une
      // correction porte un motif que l'élève lit (0.04.4) — elle se fait dans *Saisie*.
      if (notees.has(personneId) && !(ecraser && !devoir.renduLe)) {
        contredits.push(personneId);
        continue;
      }

      if (existantes.has(personneId)) {
        await tx
          .update(notes)
          .set({ absent: true, valeur: null })
          .where(and(eq(notes.devoirId, devoir.id), eq(notes.personneId, personneId)));
      } else {
        await tx.insert(notes).values({
          id: crypto.randomUUID(),
          devoirId: devoir.id,
          personneId,
          valeur: null,
          absent: true
        });
      }

      continue;
    }

    /**
     * **Redevenu présent, la ligne d'absence s'en va.** Elle ne devient pas
     * une note vide : « pas encore corrigé » est un état, pas une valeur, et
     * il se dit par l'absence de ligne (règle 9).
     */
    if (existantes.has(personneId) && !notees.has(personneId)) {
      await tx
        .delete(notes)
        .where(and(eq(notes.devoirId, devoir.id), eq(notes.personneId, personneId), eq(notes.absent, true)));
    }
  }

  return contredits;
}
