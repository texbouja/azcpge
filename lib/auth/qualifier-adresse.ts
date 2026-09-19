/**
 * **Qualifier une saisie de connexion.**
 *
 * Le nom de connexion du centre est l'adresse entièrement qualifiée —
 * `nom.prenom@mpstar.ma` — et Stalwart n'accepte qu'elle : la partie locale
 * seule reçoit un 401. Le seul raccourci toléré est donc posé **ici**, par le
 * socle : `nom.prenom` se complète du domaine du centre.
 *
 * C'est délibérément le seul. Aucun autre alias n'ouvre de session, et ce
 * n'est pas qu'une affaire d'écran : l'étalon `b` a perdu
 * `authenticateWithAlias`, si bien qu'un alias de l'annuaire ne peut pas non
 * plus servir à se connecter. La règle tient par ce que le serveur refuse,
 * pas seulement par ce que le formulaire arrange.
 */
export function qualifierAdresse(saisie: string, domaine: string): string {
  const nom = saisie.trim();

  // Une saisie déjà qualifiée ne se touche pas — y compris la forme
  // `cible%maitre` de l'usurpation Stalwart, qui porte son propre `@`.
  if (!nom || nom.includes('@')) return nom;

  const centre = domaine.trim().toLowerCase().replace(/^@/, '');

  // Sans domaine configuré, on ne devine pas : la saisie part telle quelle et
  // le serveur tranche. Inventer un domaine ferait échouer la connexion avec
  // un message qui parlerait d'autre chose.
  return centre ? `${nom}@${centre}` : nom;
}
