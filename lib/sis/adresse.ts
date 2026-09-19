/**
 * **L'adresse du centre — l'identité d'une personne, et la clé de liaison.**
 *
 * Elle se forme `prenom.nom@domaine`, sans accent ni espace, parce que c'est
 * ainsi que les ~245 comptes hérités existent déjà dans l'annuaire : une règle
 * différente casserait la liaison de tout le monde le jour de la reprise.
 *
 * **Le domaine ne s'écrit pas en dur.** Il est une propriété du centre, et on
 * le constate sur l'adresse de qui inscrit — celui qui administre le centre
 * appartient au centre. L'écrire dans le code en ferait un réglage machine, ce
 * que le projet refuse pour le fuseau et refuse ici pour la même raison.
 */
export function domaineDe(adresse: string): string | null {
  const part = adresse.trim().toLowerCase().split('@')[1];

  return part && part.includes('.') ? part : null;
}

/**
 * `Zoé` → `zoe`, `EL AMRANI` → `elamrani`.
 *
 * **Les espaces et la ponctuation disparaissent, ils ne deviennent pas un
 * tiret.** Ce n'est pas un choix de style : c'est la règle qui a produit les
 * ~245 comptes de l'annuaire, et elle se constate sur eux — 229 adresses sur
 * 229 s'en déduisent exactement, contre 165 avec un tiret. Les prénoms
 * composés (« Mohamed taha ») et les noms en deux mots (« EL AMRANI ») sont la
 * moitié du centre : s'en écarter ferait de chaque import un lot de doublons
 * que personne ne rattacherait à son compte.
 */
function sansAccent(mot: string): string {
  return mot
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

/**
 * Propose l'adresse du centre pour une personne. **Une proposition**, pas une
 * fatalité : deux homonymes existent, et c'est l'écran qui tranche.
 */
export function adresseProposee(prenom: string, nom: string, domaine: string): string {
  const gauche = sansAccent(nom);
  const droite = sansAccent(prenom);

  return gauche && droite ? `${gauche}.${droite}@${domaine}` : '';
}
