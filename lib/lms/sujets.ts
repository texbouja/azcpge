/**
 * **Les sujets de concours** (chantier 0.64) — dans Files, leur seule
 * source : `Sujets de concours/<Matière>/<un dossier par sujet>/`. Un sujet
 * est un dossier qui porte un `Sujet.md` : son en-tête est la fiche, son
 * corps — s'il en a un — le texte rendu *Sur site* ; chaque PDF du dossier
 * est un autre lien de la carte. Les deux se cumulent.
 *
 * Pur : ni base, ni Files.
 */
export const CLE_RACINE = 'racine:SujetsDeConcours';
export const NOM_DE_LA_RACINE = 'Sujets de concours';
/** Les matières que la tâche pose ; une autre s'ajoute par son dossier. */
export const MATIERES_DES_SUJETS = ['Mathématiques'] as const;
