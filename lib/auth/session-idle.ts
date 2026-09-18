/**
 * **L'expiration d'inactivité — trente minutes.**
 *
 * Arbitrée par Sadik le 18 sept. 2026, avec la limite qu'il y attache et qui
 * appartient à la mesure : elle rattrape l'oubli, elle ne remplace pas
 * l'habitude de se déconnecter en quittant un poste. Trente minutes, c'est un
 * cours entier pendant lequel une session reste ouverte.
 *
 * Elle vise le cas le plus fréquent d'une salle, et celui qu'aucune règle sur
 * la fermeture d'onglet ne voit : quelqu'un s'éloigne d'un écran resté
 * ouvert.
 */
export const SESSION_IDLE_MS = 30 * 60 * 1000;

/**
 * Le pas de rafraîchissement de l'horodatage. Réécrire le cookie à chaque
 * requête coûterait un déchiffrement et un chiffrement par appel pour une
 * précision dont personne n'a l'usage : on ne réécrit qu'au-delà de ce pas.
 */
export const SESSION_ACTIVITY_STEP_MS = 5 * 60 * 1000;

/**
 * La session est-elle inactive depuis trop longtemps ?
 *
 * **Un cookie sans horodatage n'est pas expiré** : il précède le champ, et
 * déconnecter tout le monde au déploiement serait une drôle de façon
 * d'améliorer la sécurité. Il reçoit son premier horodatage à l'écriture
 * suivante.
 */
export function sessionInactive(seen: number | undefined, maintenant = Date.now()): boolean {
  if (typeof seen !== 'number' || !Number.isFinite(seen)) return false;

  return maintenant - seen > SESSION_IDLE_MS;
}

/** Faut-il réécrire l'horodatage, ou le pas n'est-il pas atteint ? */
export function activiteARafraichir(seen: number | undefined, maintenant = Date.now()): boolean {
  if (typeof seen !== 'number' || !Number.isFinite(seen)) return true;

  return maintenant - seen > SESSION_ACTIVITY_STEP_MS;
}
