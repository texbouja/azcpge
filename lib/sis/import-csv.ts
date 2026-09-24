/**
 * **Ce que les imports de personnes partagent** : les comptes qui n'en sont
 * pas, et la correspondance des noms de classe. La lecture, la vérification
 * et l'écriture ont rejoint le chemin commun (`lib/import/`, chantier 0.13).
 */
/** Les comptes qui ne sont pas des personnes : un fichier ne les inscrit pas. */
export const NON_PERSONNES = new Set([
  'admin',
  'sisadmin',
  'recette',
  'recette-totp',
  'diffuseur',
  'temoin'
]);

/**
 * La classe `MP*` est le groupe `mps` dans l'annuaire : l'étoile se dit « s ».
 * Normaliser en minuscules ne suffit donc pas, et le découvrir à la poussée
 * plutôt qu'ici rattacherait les élèves de MP* à rien du tout.
 */
export function normaliserClasse(nom: string): string {
  return nom.trim().toLowerCase().replace(/\s+/g, '').replace(/\*/g, 's');
}
