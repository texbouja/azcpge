import { eq } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type * as schema from '@/db/schema';
import { rbacLiens } from '@/db/schema';

type Base = PostgresJsDatabase<typeof schema>;

/**
 * **Ce qu'un lien à une classe donne le droit de voir** (chantier 0.04,
 * règle 21).
 *
 * Le centre a deux tableaux et ils se rencontrent sans se répéter :
 * `rbac_ecrans` dit *quel rôle peut faire quoi*, `rbac_liens` dit *sur qui*.
 * Ce module lit le second.
 *
 * **Il ne connaît aucune classe.** Ce sont les natures de lien qui se
 * déclarent en base ; les classes viennent des affectations et des
 * inscriptions, qui restent la seule source de « qui enseigne où ».
 */

/** Comment une personne tient à une classe. */
export type NatureDeLien = 'enseigne' | 'enseigne_anterieur' | 'etudie';

/**
 * Jusqu'où le lien porte **à l'intérieur** de la classe.
 *
 * `classe` — tout le monde y est visible ; `soi` — la personne seulement.
 * C'est la différence entre le professeur qui voit qui manque et l'élève qui
 * voit ses propres absences.
 */
export type Etendue = 'classe' | 'soi';

/** Une ligne du tableau, telle qu'elle se lit. */
export interface LigneDeLien {
  lien: NatureDeLien;
  ecran: string;
  action: string;
  etendue: Etendue;
}

/** Le tableau entier — une dizaine de lignes, qui ne bougent pas à la rentrée. */
export type TableauDesLiens = LigneDeLien[];

export async function lireLeTableauDesLiens(base: Base): Promise<TableauDesLiens> {
  const lignes = await base
    .select({
      lien: rbacLiens.lien,
      ecran: rbacLiens.ecran,
      action: rbacLiens.action,
      etendue: rbacLiens.etendue
    })
    .from(rbacLiens);

  return lignes as TableauDesLiens;
}

/** Le tableau restreint à un écran — ce qu'on lit avant de répondre. */
export async function liensDeLEcran(base: Base, ecran: string): Promise<TableauDesLiens> {
  const lignes = await base
    .select({
      lien: rbacLiens.lien,
      ecran: rbacLiens.ecran,
      action: rbacLiens.action,
      etendue: rbacLiens.etendue
    })
    .from(rbacLiens)
    .where(eq(rbacLiens.ecran, ecran));

  return lignes as TableauDesLiens;
}

/**
 * Ce qu'un lien ouvre sur un écran, ou `null` s'il n'ouvre rien.
 *
 * **`null` est un refus, pas un vide.** L'absence de ligne vaut refus, comme
 * pour `rbac_ecrans` : les deux tables sont des listes blanches, et rien ne
 * s'accorde par défaut.
 */
export function etendueDuLien(
  tableau: TableauDesLiens,
  lien: NatureDeLien,
  ecran: string,
  action: string
): Etendue | null {
  const ligne = tableau.find((l) => l.lien === lien && l.ecran === ecran && l.action === action);
  return ligne?.etendue ?? null;
}

/**
 * L'étendue la plus large que les liens d'une personne lui donnent sur un
 * écran — `null` si aucun ne l'ouvre.
 *
 * **Le cumul prend le plus large**, comme pour les rôles. Un professeur dont
 * l'enfant est dans une de ses classes tient deux liens ; lui rendre `soi`
 * parce qu'il est aussi parent lui retirerait ce que son enseignement donne.
 */
export function etendueLaPlusLarge(
  tableau: TableauDesLiens,
  liens: NatureDeLien[],
  ecran: string,
  action: string
): Etendue | null {
  const etendues = liens
    .map((l) => etendueDuLien(tableau, l, ecran, action))
    .filter((e): e is Etendue => e !== null);

  if (etendues.length === 0) return null;
  return etendues.includes('classe') ? 'classe' : 'soi';
}
