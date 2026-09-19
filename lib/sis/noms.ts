/**
 * **La forme des noms — `NOM` en capitales, `Prénom` capitalisé.**
 *
 * Une convention d'affichage, et c'est précisément pour ça qu'elle se tient à
 * l'écriture : une liste où « EL AMRANI » voisine avec « El amrani » et
 * « el amrani » se lit mal, se trie mal, et laisse croire à trois personnes.
 * Le nom en capitales dit **où finit le nom et où commence le prénom**, ce
 * qu'aucune autre marque ne dit dans « Mohamed Taha Bangri ».
 *
 * Elle n'a **aucun effet sur l'identité** : l'adresse du centre se forme en
 * minuscules sans ponctuation, et ne bouge donc pas quand la casse change.
 * C'est ce qui permet de conformer l'existant sans rien casser.
 */

/** `el amrani` → `EL AMRANI`. Les espaces multiples se réduisent. */
export function normaliserNom(nom: string): string {
  return nom.trim().replace(/\s+/g, ' ').toLocaleUpperCase('fr');
}

/**
 * `mohamed taha` → `Mohamed Taha` : **la première lettre de chaque prénom**,
 * et elle seule. Une personne peut en porter plusieurs, séparés par une
 * espace — d'où le traitement mot à mot.
 *
 * Le tiret et l'apostrophe **ne séparent pas deux prénoms** : `jean-pierre`
 * est un prénom, pas deux, et devient `Jean-pierre`. Capitaliser après le
 * tiret serait décider à la place des familles de la façon dont leur prénom
 * s'écrit.
 */
export function normaliserPrenom(prenom: string): string {
  return prenom
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('fr')
    .split(' ')
    .map((mot) => (mot ? mot[0].toLocaleUpperCase('fr') + mot.slice(1) : mot))
    .join(' ');
}

/** La forme d'affichage du centre : « Prénom NOM ». */
export function nomAffiche(prenom: string, nom: string): string {
  return `${normaliserPrenom(prenom)} ${normaliserNom(nom)}`.trim();
}
