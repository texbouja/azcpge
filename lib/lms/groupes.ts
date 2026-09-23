/**
 * **Les groupes du LMS — leurs noms, et qui en est.**
 *
 * Le LMS partage par groupes Stalwart, jamais par personnes : un document
 * publié à une promotion suit la promotion, et une affectation qui change
 * change le groupe sans qu'on repartage rien (plan 0.20, § 8). Ces groupes se
 * **tirent des données** du SIS ; aucun n'est écrit ici, seule la règle qui
 * les nomme l'est.
 *
 * | groupe | exemple | membres |
 * | --- | --- | --- |
 * | promotion | `mpsi1-2026` | les élèves d'une classe, une année |
 * | niveau | `mpsi2026` | les élèves d'un niveau, une année |
 * | matière-niveau | `maths-mpsi` | les professeurs d'une matière à un niveau |
 * | professeurs | `profs` | tous les professeurs de l'année |
 * | direction | `direction` | les comptes `superStaff` |
 *
 * **Le tiret sépare, l'absence de tiret colle.** Une promotion garde le tiret
 * entre sa classe et son année, parce que `mpsi12026` ne se découpe plus ; un
 * niveau n'en a pas (`mpsi2026`, Sadik, 23 sept.). Les deux restent distincts
 * même quand une classe est seule de son niveau : `ecs1-2026` et `ecs12026`.
 *
 * **Les groupes d'élèves portent l'année de rentrée et s'accumulent** : un
 * élève de MP garde la promotion de sa MPSI, pour relire ce qu'on lui y a
 * publié. Ceux des professeurs n'en portent pas : un espace commun sert ceux
 * qui enseignent maintenant.
 */

export const GROUPE_PROFS = 'profs';
export const GROUPE_DIRECTION = 'direction';

/** L'année de rentrée d'une année scolaire : `2026-2027` → `2026`. */
export function anneeDeRentree(annee: string): string {
  const m = /^(\d{4})/.exec(annee.trim());

  if (!m) throw new Error(`« ${annee} » n'est pas une année scolaire.`);

  return m[1];
}

/**
 * Un morceau de partie locale : minuscules, sans accent, un tiret pour tout
 * ce qui n'est ni lettre ni chiffre. `Éco-Droit` → `eco-droit`.
 */
export function partieLocale(texte: string): string {
  return texte
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function groupeDePromotion(adresseGroupe: string, annee: string): string {
  return `${partieLocale(adresseGroupe)}-${anneeDeRentree(annee)}`;
}

export function groupeDeNiveau(niveau: string, annee: string): string {
  return `${partieLocale(niveau).replace(/-/g, '')}${anneeDeRentree(annee)}`;
}

export function groupeMatiereNiveau(matiereNomCourt: string, niveau: string): string {
  return `${partieLocale(matiereNomCourt)}-${partieLocale(niveau)}`;
}

export interface ClasseDuCentre {
  annee: string;
  niveau: string;
  /** Le groupe Stalwart de la classe — `mpsi1`, `mps`. */
  adresseGroupe: string | null;
}

export interface EnseignementDuCentre {
  annee: string;
  niveau: string;
  matiereNomCourt: string;
}

/**
 * **Tous les groupes que le SIS tient**, tirés des données — ceux qu'une
 * poussée a le droit d'ôter à quelqu'un. Un groupe hors de cette liste (le
 * compte de ressource `lms`, un groupe posé à la main) n'est jamais retiré.
 *
 * Les groupes de classe en font partie : la poussée les tenait déjà seule.
 */
export function groupesTenus(
  classes: ClasseDuCentre[],
  matieresNomCourt: string[],
  niveaux: string[]
): Set<string> {
  const tenus = new Set<string>([GROUPE_PROFS, GROUPE_DIRECTION]);

  for (const classe of classes) {
    tenus.add(groupeDeNiveau(classe.niveau, classe.annee));
    if (classe.adresseGroupe) {
      tenus.add(partieLocale(classe.adresseGroupe));
      tenus.add(groupeDePromotion(classe.adresseGroupe, classe.annee));
    }
  }

  for (const matiere of matieresNomCourt) {
    for (const niveau of niveaux) tenus.add(groupeMatiereNiveau(matiere, niveau));
  }

  return tenus;
}

export interface PersonneDuCentre {
  /** Ses inscriptions, toutes années. */
  inscriptions: ClasseDuCentre[];
  /** Ses affectations, toutes années — seules celles de l'année comptent. */
  enseignements: EnseignementDuCentre[];
  /** Sa fonction au centre, s'il en a une (`parametres.fonctions`). */
  fonction?: string | null;
}

export interface GroupesVoulus {
  /**
   * Le groupe de sa classe de l'année — celui de son calendrier. Il existe
   * déjà ou il manque ; le LMS ne le crée pas, la classe est l'affaire du SIS.
   */
  classe: string | null;
  /** Les groupes du LMS : ils se créent s'ils manquent. */
  lms: string[];
}

/**
 * **Les groupes dont une personne doit être**, cette année.
 *
 * - le groupe de sa classe de l'année ;
 * - la promotion et le niveau de chacune de ses inscriptions, toutes années ;
 * - pour qui enseigne cette année : chaque matière-niveau, et `profs` ;
 * - pour la direction : `direction`.
 */
export function groupesDeLaPersonne(personne: PersonneDuCentre, anneeCourante: string): GroupesVoulus {
  const lms = new Set<string>();
  let classe: string | null = null;

  for (const inscription of personne.inscriptions) {
    lms.add(groupeDeNiveau(inscription.niveau, inscription.annee));
    if (inscription.adresseGroupe) {
      lms.add(groupeDePromotion(inscription.adresseGroupe, inscription.annee));
      if (inscription.annee === anneeCourante) classe = partieLocale(inscription.adresseGroupe);
    }
  }

  const enseigne = personne.enseignements.filter((e) => e.annee === anneeCourante);
  for (const e of enseigne) lms.add(groupeMatiereNiveau(e.matiereNomCourt, e.niveau));
  if (enseigne.length > 0) lms.add(GROUPE_PROFS);

  if (personne.fonction === 'superStaff') lms.add(GROUPE_DIRECTION);

  return { classe, lms: [...lms] };
}

/**
 * **Les appartenances à écrire** : celles que le SIS ne tient pas restent,
 * celles qu'il tient sont remplacées par ce qu'il attend.
 *
 * `nomDe` rend le nom d'un groupe par son identifiant ; un identifiant inconnu
 * est gardé — on n'ôte pas ce qu'on ne sait pas nommer.
 */
export function appartenancesVoulues(
  actuelles: string[],
  nomDe: (id: string) => string | undefined,
  tenus: Set<string>,
  voulues: string[]
): string[] {
  const gardees = actuelles.filter((id) => {
    const nom = nomDe(id);
    return nom === undefined || !tenus.has(nom);
  });

  return [...new Set([...gardees, ...voulues])];
}
