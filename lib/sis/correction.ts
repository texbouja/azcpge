/**
 * **Les règles de la correction d'une fiche**, hors de toute base.
 *
 * Elles vivent ici parce qu'elles se prouvent seules : ce sont des décisions,
 * pas des accès. La route s'en sert et ne les redit pas — une règle écrite à
 * deux endroits finit par y être écrite de deux façons.
 */

/** Les statuts qui se posent à la main ; `candidat` et `eleve` se déduisent. */
const EXPLICITES = new Set(['enseignant', 'administration', 'direction', 'ancien']);

/**
 * **Le statut d'un élève se déduit de son inscription.**
 *
 * Une inscription ne peut pas exister sans classe, et un candidat n'en a
 * aucune : être inscrit *est* être élève. Saisir les deux, ce serait se donner
 * deux vérités — un candidat portant une classe, un élève sans — et devoir
 * arbitrer un jour laquelle ment.
 *
 * Ce qui ne se déduit pas garde la main : un enseignant ne devient pas élève
 * parce qu'on lui retire une inscription, et un ancien ne redevient pas
 * candidat.
 */
export function statutDeduit(demande: string, actuel: string, aUneClasse: boolean): string {
  if (EXPLICITES.has(demande)) return demande;
  if (EXPLICITES.has(actuel)) return actuel;

  return aUneClasse ? 'eleve' : 'candidat';
}

/**
 * Ce que la trace retient d'une correction.
 *
 * La base n'admettant qu'une inscription par personne et par année, changer de
 * classe **réécrit** la ligne : la trace est le seul endroit où la classe
 * d'avant survit. Quand rien de tel ne s'est passé, elle dit simplement que la
 * fiche a bougé — une trace qui ment sur un changement de classe serait pire
 * qu'une trace vague.
 */
export function detailDeLaTrace(ancienne: string | null | undefined, nouvelle: string | null | undefined): string {
  if (nouvelle && ancienne && ancienne !== nouvelle) return `classe ${ancienne} → ${nouvelle}`;
  if (nouvelle && !ancienne) return `inscrite en ${nouvelle}`;

  return 'fiche corrigée';
}

/**
 * **L'adresse du centre se verrouille dès qu'un compte existe.**
 *
 * Elle est l'identité de la personne *et* la clé qui la relie à son compte :
 * la changer après coup laisserait une fiche pointant vers une adresse que
 * l'annuaire ne connaît pas. Tant qu'aucun compte n'existe, elle est libre —
 * c'est même le cas ordinaire avant l'invitation.
 *
 * L'état du compte se **constate** dans l'annuaire ; il ne se déduit pas de
 * l'état d'invitation, qui dit ce que nous avons fait, pas ce qui existe.
 */
export function adresseVerrouillee(ancienne: string, demandee: string, compte: string): boolean {
  return demandee !== ancienne && compte !== 'absent';
}
