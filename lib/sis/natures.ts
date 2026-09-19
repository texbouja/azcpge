/**
 * **Les natures d'une séance — la liste, une seule fois.**
 *
 * Elle vivait à quatre endroits : la contrainte de la base, la route qui pose
 * une règle, celle qui la corrige, et le formulaire. Le TD est entré dans
 * trois d'entre eux. Le quatrième — la pose — a continué de le refuser
 * pendant que le formulaire le proposait : on pouvait convertir une règle en
 * TD, jamais en créer un.
 *
 * C'est le défaut ordinaire d'une règle écrite plusieurs fois : elle finit
 * par y être écrite de plusieurs façons, et c'est l'endroit qu'on a oublié
 * qui parle en dernier. Une épreuve tient désormais cette liste et le `CHECK`
 * de la migration côte à côte.
 */
export const NATURES_DE_SEANCE = ['cours', 'td', 'tp', 'preparation'] as const;

export type NatureDeSeance = (typeof NATURES_DE_SEANCE)[number];

const CONNUES: ReadonlySet<string> = new Set(NATURES_DE_SEANCE);

export function estUneNature(valeur: string): valeur is NatureDeSeance {
  return CONNUES.has(valeur);
}

/**
 * Le mot français de chaque nature, **pour ce qui se lit hors de
 * l'application** : un titre d'événement dans l'agenda d'un téléphone, qui ne
 * porte aucune de nos traductions. À l'écran, c'est `t('type_…')` qui parle.
 */
export const MOT_DE_LA_NATURE: Record<NatureDeSeance, string> = {
  cours: 'Cours',
  td: 'TD',
  tp: 'TP',
  preparation: 'Préparation'
};
