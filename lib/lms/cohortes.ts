/**
 * **Les cohortes des professeurs** (chantier 0.20.1, lot 2) — qui les forme,
 * qui les corrige, qui les retire.
 *
 * Le professeur forme les siennes ; il les corrige, et ceux qu'il en fait
 * encadrants aussi quand la cohorte leur donne `editer`. La direction
 * (`consulter_tout`) a un droit de regard sur toutes : elle ajoute et retire
 * (0.14, plan § 8.4). Seuls le créateur et la direction retirent.
 *
 * Pur : la cohorte et la personne viennent de l'appelant.
 */
export interface Qui {
  adresse: string;
  personneId: string | null;
  /** Le droit de publier dans le LMS : former une cohorte. */
  publier: boolean;
  /** Le regard de la direction, sur toutes. */
  tout: boolean;
}

export interface CohorteDeProfesseur {
  creePar: string;
  animateurs: readonly string[];
  droitAnimateurs: string;
}

const estCreateur = (c: CohorteDeProfesseur, q: Qui) => c.creePar.toLowerCase() === q.adresse.toLowerCase();

export const peutFormer = (q: Qui) => q.publier || q.tout;

export function peutCorriger(c: CohorteDeProfesseur, q: Qui): boolean {
  if (q.tout || estCreateur(c, q)) return true;
  return !!q.personneId && c.droitAnimateurs === 'editer' && c.animateurs.includes(q.personneId);
}

export const peutRetirer = (c: CohorteDeProfesseur, q: Qui) => q.tout || estCreateur(c, q);
