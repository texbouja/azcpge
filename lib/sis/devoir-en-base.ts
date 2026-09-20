import { eq, inArray, sql } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type * as schema from '@/db/schema';
import { devoirs, matieres, notes, periodesClasses, inscriptions } from '@/db/schema';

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

export interface FaceMetier {
  matiereId: string;
  /** `null` tant que les notes ne sont pas saisies : il se décide avec le sujet. */
  bareme: string | null;
  coefficient: string;
}

/**
 * **Fait exister l'entrée du devoir, la corrige, ou la retire** — selon ce que
 * la période est devenue.
 *
 * Trois passages, et ils suivent le geste plutôt que de le deviner :
 *
 * - la période **devient** un devoir : l'entrée naît ;
 * - elle **reste** un devoir : sa face métier se corrige, si on la redit ;
 * - elle **cesse** d'en être un : l'entrée s'en va — la matrice a déjà refusé
 *   le cas où elle portait des notes.
 */
export async function accorderLeDevoir(
  tx: Transaction,
  entree: {
    periodeId: string;
    nature: string;
    face: FaceMetier | null;
    /** Qui agit — la trace du devoir est nominative comme les autres. */
    parId: string | null;
  }
): Promise<'ne' | 'corrige' | 'retire' | 'rien'> {
  const existant = await devoirDeLaPeriode(tx, entree.periodeId);

  if (entree.nature !== 'devoir') {
    if (!existant) return 'rien';
    await tx.delete(devoirs).where(eq(devoirs.id, existant.id));
    return 'retire';
  }

  if (!existant) {
    // Sans face métier, pas d'entrée : la route l'a exigée avant d'en arriver
    // ici, et le redire ici serait une seconde vérité sur la même règle.
    if (!entree.face) return 'rien';

    await tx.insert(devoirs).values({
      id: crypto.randomUUID(),
      periodeId: entree.periodeId,
      matiereId: entree.face.matiereId,
      bareme: entree.face.bareme,
      coefficient: entree.face.coefficient,
      creePar: entree.parId
    });

    return 'ne';
  }

  if (!entree.face) return 'rien';

  await tx
    .update(devoirs)
    .set({
      matiereId: entree.face.matiereId,
      bareme: entree.face.bareme,
      coefficient: entree.face.coefficient
    })
    .where(eq(devoirs.id, existant.id));

  return 'corrige';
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
