/**
 * **Les élèves d'une séance de colle ou de simulation** (0.22.23, lot 2).
 *
 * La séance les porte (`seances_eleves`). Le groupe ne sert qu'à les poser :
 * quand la colle se place, et tant qu'elle est à venir sans appel — un élève
 * changé de groupe change ses colles futures, jamais celles qui ont eu lieu.
 */
import { and, asc, eq, gte, inArray, isNull, sql } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type * as schema from '@/db/schema';
import { personnes, seances, seancesEleves } from '@/db/schema';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { heureMuraleDuCentre } from '@/lib/sis/horloge';
import { NATURES_DE_COLLOSCOPE } from '@/lib/sis/natures';

type Base = PostgresJsDatabase<typeof schema>;
type Ecrivain = Pick<Base, 'select' | 'insert' | 'delete' | 'execute'>;

export interface EleveDeLaSeance {
  id: string;
  nom: string;
  prenom: string;
}

/** Les élèves de chaque séance, par nom. */
export async function elevesDesSeances(base: Pick<Base, 'select'>, seanceIds: string[]): Promise<Map<string, EleveDeLaSeance[]>> {
  const parSeance = new Map<string, EleveDeLaSeance[]>();
  const ids = [...new Set(seanceIds)];
  if (!ids.length) return parSeance;
  const lignes = await base
    .select({ seanceId: seancesEleves.seanceId, id: personnes.id, nom: personnes.nom, prenom: personnes.prenom })
    .from(seancesEleves)
    .innerJoin(personnes, eq(personnes.id, seancesEleves.personneId))
    .where(inArray(seancesEleves.seanceId, ids))
    .orderBy(asc(personnes.nom), asc(personnes.prenom));
  for (const { seanceId, ...e } of lignes) (parSeance.get(seanceId) ?? parSeance.set(seanceId, []).get(seanceId)!).push(e);
  return parSeance;
}

/** Les séances (de ces natures) dont une personne est l'élève — une sous-requête. */
export const seancesDeLEleve = (base: Pick<Base, 'select'>, personneId: string) =>
  base.select({ id: seancesEleves.seanceId }).from(seancesEleves).where(eq(seancesEleves.personneId, personneId));

/**
 * **Poser les élèves de ces séances** depuis leur groupe : ses membres
 * inscrits dans la classe de la séance, cette année-là. Remplace ce qui y
 * était. À l'appelant de ne passer que des séances qui peuvent encore
 * changer.
 */
export async function poserLesElevesDesSeances(tx: Ecrivain, seanceIds: string[]): Promise<void> {
  const ids = [...new Set(seanceIds)];
  for (let i = 0; i < ids.length; i += 500) {
    const lot = ids.slice(i, i + 500);
    await tx.delete(seancesEleves).where(inArray(seancesEleves.seanceId, lot));
    await tx.execute(sql`
      INSERT INTO seances_eleves (seance_id, personne_id)
      SELECT s.id, m.personne_id
      FROM seances s
      JOIN cohortes_membres m ON m.cohorte_id = s.cohorte_id
      JOIN inscriptions ins ON ins.personne_id = m.personne_id AND ins.classe_id = s.classe_id AND ins.annee = s.annee
      WHERE s.id IN (${sql.join(lot.map((id) => sql`${id}`), sql`, `)})
      ON CONFLICT DO NOTHING`);
  }
}

/**
 * **Un groupe a changé** : ses séances à venir, sans appel, reprennent ses
 * membres. Les autres gardent ceux qui y étaient.
 */
export async function suivreLesGroupes(tx: Ecrivain, cohorteIds: string[], maintenant: Date): Promise<void> {
  const ids = [...new Set(cohorteIds)];
  if (!ids.length) return;
  const { fuseau } = await lireLaConfiguration(tx);
  const mural = heureMuraleDuCentre(maintenant, fuseau);
  const aVenir = await tx
    .select({ id: seances.id })
    .from(seances)
    .where(and(inArray(seances.cohorteId, ids), inArray(seances.type, [...NATURES_DE_COLLOSCOPE]), isNull(seances.appelLe), gte(seances.debut, mural)));
  await poserLesElevesDesSeances(tx, aVenir.map((s) => s.id));
}
