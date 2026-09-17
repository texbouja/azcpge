/**
 * **Deux sortes de temps, et l'endroit où l'on choisit.**
 *
 * Les heures de séance se stockent en **heure murale** — `timestamp without
 * time zone`, jamais un instant. Le Maroc revient au GMT le 20 septembre 2026,
 * et l'horloge du couloir est la seule référence : un cours de huit heures est
 * à huit heures, il ne se décale pas d'une heure une partie de l'année.
 *
 * Mais tout n'est pas une heure de couloir. Quand une invitation a été remise,
 * quand une entrée a été consignée — ce sont des **instants**, et leur ordre
 * compte plus que leur affichage. En heure murale, le passage au GMT ferait
 * reculer une heure d'horodatages et une trace paraîtrait remonter le temps,
 * exactement là où l'on cherche à reconstituer une suite de gestes.
 *
 * D'où deux constructeurs nommés, et **aucune colonne de temps qui ne passe par
 * l'un des deux**. Le choix se lit à chaque ligne du schéma au lieu de se
 * deviner d'un `withTimezone` perdu dans un coin :
 *
 * | | Pour quoi | Ce qui la commande |
 * | --- | --- | --- |
 * | `heureMurale` | ce que le centre lit sur une horloge — séance, colle, trimestre, appel | l'horloge du couloir |
 * | `instant` | ce que la machine a fait et quand — trace, invitation, remise | l'ordre des faits |
 *
 * Le doute se tranche par une question : *si le fuseau change cette nuit, cette
 * valeur doit-elle rester le même chiffre à l'écran ?* Oui pour la première
 * colonne, non pour la seconde.
 */
import { timestamp } from 'drizzle-orm/pg-core';

/**
 * `YYYY-MM-DDTHH:MM`, sans zone — `mode: 'string'` pour qu'aucun `Date` ne
 * s'interpose et ne ramène un fuseau par la fenêtre.
 */
export const heureMurale = (nom: string) => timestamp(nom, { withTimezone: false, mode: 'string' });

/** Un instant vrai, avec sa zone, pour ce qui se relit dans l'ordre. */
export const instant = (nom: string) => timestamp(nom, { withTimezone: true, mode: 'date' });