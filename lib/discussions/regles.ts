import { GROUPE_DIRECTION, GROUPE_PROFS, groupeDeNiveau, groupeDePromotion, groupeMatiereNiveau, partieLocale } from '@/lib/lms/groupes';

/**
 * **Les salons des discussions, tirés des groupes** (chantier 0.95, plan § 4).
 *
 * Un salon par groupe Stalwart reconduit, nommé comme lui, et ses membres
 * suivent le groupe — à une différence près, arbitrée par Sadik : le salon
 * d'une **promotion** reçoit aussi les professeurs de la classe, cette
 * année-là. Ceux des élèves s'accumulent, comme leurs groupes.
 *
 * | salon | membres |
 * | --- | --- |
 * | promotion `mpsi1-2026` | ses élèves, et ses professeurs de l'année |
 * | niveau `mpsi2026` | les élèves du niveau, l'année |
 * | matière-niveau `maths-mpsi` | qui enseigne la matière au niveau, cette année |
 * | `profs` | qui enseigne cette année |
 * | `direction` | les comptes `superStaff` |
 *
 * Pur : la tâche lit la base, ceci décide.
 */

export interface InscriptionLue {
  adresse: string;
  annee: string;
  niveau: string;
  classe: string;
  adresseGroupe: string | null;
}

export interface AffectationLue {
  adresse: string;
  annee: string;
  niveau: string;
  classe: string;
  adresseGroupe: string | null;
  matiereNomCourt: string;
  matiere: string;
}

export interface SalonVoulu {
  nom: string;
  membres: Set<string>;
}

/** La partie locale d'une adresse du centre : l'identifiant Matrix. */
export const localpart = (adresse: string) => adresse.trim().toLowerCase().split('@')[0];

export function salonsVoulus(
  inscriptions: InscriptionLue[],
  affectations: AffectationLue[],
  direction: string[],
  anneeCourante: string
): Map<string, SalonVoulu> {
  const salons = new Map<string, SalonVoulu>();
  const ajouter = (groupe: string, nom: string, adresse: string) => {
    const s = salons.get(groupe) ?? { nom, membres: new Set<string>() };
    s.membres.add(localpart(adresse));
    salons.set(groupe, s);
  };
  const rentree = (annee: string) => annee.slice(0, 4);

  for (const i of inscriptions) {
    ajouter(groupeDeNiveau(i.niveau, i.annee), `${i.niveau} ${rentree(i.annee)}`, i.adresse);
    if (i.adresseGroupe) ajouter(groupeDePromotion(i.adresseGroupe, i.annee), `${i.classe} ${rentree(i.annee)}`, i.adresse);
  }
  for (const a of affectations) {
    if (a.adresseGroupe) ajouter(groupeDePromotion(a.adresseGroupe, a.annee), `${a.classe} ${rentree(a.annee)}`, a.adresse);
    if (a.annee !== anneeCourante) continue;
    ajouter(groupeMatiereNiveau(a.matiereNomCourt, a.niveau), `${a.matiere} ${a.niveau}`, a.adresse);
    ajouter(GROUPE_PROFS, 'Professeurs', a.adresse);
  }
  for (const d of direction) ajouter(GROUPE_DIRECTION, 'Direction', d);
  return salons;
}

/** L'alias d'un salon : `#mpsi1-2026:mpstar.ma`. */
export const aliasDuSalon = (groupe: string, serveur: string) => `#${partieLocale(groupe)}:${serveur}`;

/** Ce qu'il faut faire d'un salon : qui y faire entrer, qui en faire sortir. Le compte du centre reste. */
export function ecartDuSalon(voulus: Set<string>, presents: Set<string>, garde: string): { entrer: string[]; sortir: string[] } {
  return {
    entrer: [...voulus].filter((m) => !presents.has(m)).sort(),
    sortir: [...presents].filter((m) => m !== garde && !voulus.has(m)).sort()
  };
}
