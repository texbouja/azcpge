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
  /** Formée par la direction (15 nov. 2026) : elle seule la corrige ; ses encadrants y publient. */
  parLaDirection?: boolean;
}

const estCreateur = (c: CohorteDeProfesseur, q: Qui) => c.creePar.toLowerCase() === q.adresse.toLowerCase();

export const peutFormer = (q: Qui) => q.publier || q.tout;

export function peutCorriger(c: CohorteDeProfesseur, q: Qui): boolean {
  if (q.tout) return true;
  // Une activité de la direction — une concentration — ne se corrige que par elle (Sadik, 15 nov. 2026).
  if (c.parLaDirection) return false;
  if (estCreateur(c, q)) return true;
  return !!q.personneId && c.droitAnimateurs === 'editer' && c.animateurs.includes(q.personneId);
}

export const peutRetirer = (c: CohorteDeProfesseur, q: Qui) => q.tout || (!c.parLaDirection && estCreateur(c, q));

/**
 * **Une classe entière compte pour une entrée** (plan § 3 bis) : les membres
 * d'une cohorte qui couvrent tous les inscrits d'une classe cèdent la place à
 * sa promotion. Rend les classes couvertes et les membres qui restent un à
 * un. Une classe vide ne couvre rien.
 */
export function replier(
  membres: ReadonlySet<string>,
  inscritsParClasse: ReadonlyMap<string, readonly string[]>
): { classes: string[]; restants: string[] } {
  const classes: string[] = [];
  const couverts = new Set<string>();
  for (const [classeId, inscrits] of inscritsParClasse) {
    if (inscrits.length > 0 && inscrits.every((p) => membres.has(p))) {
      classes.push(classeId);
      for (const p of inscrits) couverts.add(p);
    }
  }
  return { classes: classes.sort(), restants: [...membres].filter((p) => !couverts.has(p)).sort() };
}

/** Le plafond que Stalwart nomme en refusant un partage (« max: N »), ou rien. */
export function plafondRefuse(message: string): number | null {
  const m = /Maximum number of shares per item exceeded \(max: (\d+)\)/.exec(message);
  return m ? Number(m[1]) : null;
}
