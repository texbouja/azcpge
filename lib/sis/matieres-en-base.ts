import { asc, eq, sql } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type * as schema from '@/db/schema';
import { affectations, matieres, seances } from '@/db/schema';
import { examinerLaMatiere, identifiantNeuf, type Matiere, type RefusDeMatiere } from '@/lib/sis/matieres';

type Base = PostgresJsDatabase<typeof schema>;

/** La clé des groupes d'une matière, en colonne de requête : sa clé figée, ou son nom court. */
export const cleDeLaMatiere = sql<string>`coalesce(${matieres.cle}, ${matieres.nomCourt})`;

export class MatiereRefusee extends Error {
  constructor(readonly code: RefusDeMatiere | 'matiere_inconnue') {
    super(code);
  }
}

export async function lesMatieres(base: Base): Promise<Matiere[]> {
  return base
    .select({ id: matieres.id, nom: matieres.nom, nomCourt: matieres.nomCourt, cle: matieres.cle })
    .from(matieres)
    .orderBy(asc(matieres.rang), asc(matieres.nom));
}

/** Une matière neuve, en fin de liste ; sa clé de groupes est son nom court. */
export async function ajouterUneMatiere(base: Base, voulue: { nom: string; nomCourt: string }): Promise<Matiere> {
  return base.transaction(async (tx) => {
    await tx.execute(sql`LOCK TABLE matieres IN SHARE ROW EXCLUSIVE MODE`);
    const existantes = await lesMatieres(tx as unknown as Base);
    const examen = examinerLaMatiere(existantes, voulue);
    if (!examen.ok) throw new MatiereRefusee(examen.refus);
    const [{ rang }] = await tx.select({ rang: sql<number>`coalesce(max(${matieres.rang}), 0)::int` }).from(matieres);
    const neuve = { id: identifiantNeuf(existantes, examen.nom), nom: examen.nom, nomCourt: examen.nomCourt, cle: examen.nomCourt };
    await tx.insert(matieres).values({ ...neuve, rang: rang + 10 });
    return neuve;
  });
}

/**
 * **Renommer une matière.** Ce qui la désigne par son identifiant suit seul ;
 * la copie en texte des affectations (l'ancienne forme, encore écrite) se
 * récrit. La clé de groupes se fige au premier renommage. Rend les classes
 * dont l'emploi du temps la porte : leur calendrier se republie.
 */
export async function renommerUneMatiere(base: Base, voulue: { id: string; nom: string; nomCourt: string }): Promise<{ avant: Matiere; apres: Matiere; classes: string[] }> {
  return base.transaction(async (tx) => {
    await tx.execute(sql`LOCK TABLE matieres IN SHARE ROW EXCLUSIVE MODE`);
    const existantes = await lesMatieres(tx as unknown as Base);
    const avant = existantes.find((m) => m.id === voulue.id);
    if (!avant) throw new MatiereRefusee('matiere_inconnue');
    const examen = examinerLaMatiere(existantes, voulue);
    if (!examen.ok) throw new MatiereRefusee(examen.refus);
    const apres = { id: avant.id, nom: examen.nom, nomCourt: examen.nomCourt, cle: avant.cle ?? avant.nomCourt };
    await tx.update(matieres).set({ nom: apres.nom, nomCourt: apres.nomCourt, cle: apres.cle }).where(eq(matieres.id, avant.id));
    if (apres.nom !== avant.nom) await tx.update(affectations).set({ matiere: apres.nom }).where(eq(affectations.matiereId, avant.id));
    const classes = await tx.selectDistinct({ classeId: seances.classeId }).from(seances).where(eq(seances.matiereId, avant.id));
    return { avant, apres, classes: classes.map((c) => c.classeId).filter((c): c is string => !!c) };
  });
}
