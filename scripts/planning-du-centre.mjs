/**
 * **Le planning annuel du centre, tel que les deux PDF le disent.**
 *
 * Source : `PLANNING ANNUEL_MPSI_2627.pdf` et `PLANNING ANNUEL_MP_2627.pdf`,
 * fournis par Sadik le 19 sept. 2026. Les deux tableaux numérotent les
 * semaines à partir du **lundi 24 août 2026** ; tout le reste s'en déduit, et
 * la déduction a été vérifiée contre les dates écrites du PDF (semaine 9 =
 * lundi 19 octobre 2026, semaine 46 = lundi 5 juillet 2027).
 *
 * **Il vit ici parce que deux scripts le lisent** — celui qui pose le planning
 * dans l'agenda, et celui qui reprend la matière des devoirs. En garder deux
 * copies les ferait diverger, et l'une des deux se mettrait à poser des DS de
 * la mauvaise matière sans que rien ne le signale.
 */
const ANNEE = '2026-2027';
/** Le lundi de la semaine 1, d'où tout se compte. */
const SEMAINE_1 = '2026-08-24';

/** Le jour décalé, en arithmétique de calendrier — aucun instant. */
function jourDecale(jour, jours) {
  const [a, m, q] = jour.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, q + jours)).toISOString().slice(0, 10);
}

const lundiDe = (semaine) => jourDecale(SEMAINE_1, 7 * (semaine - 1));
const jourDe = (semaine, rang) => jourDecale(lundiDe(semaine), rang);
const SAMEDI = 5;
const VENDREDI = 4;

/**
 * **Les deux plannings.** MPSI et MP ne partagent ni leurs vacances ni leurs
 * devoirs : le tableau de chacun fait foi pour ses classes.
 */
const PLANNINGS = [
  {
    nom: 'MPSI',
    classes: ['MPSI1', 'MPSI2', 'MPSI3', 'MPSI4'],
    vacances: [9, 16, 23, 31, 38, 46],
    concentrations: [13, 27, 43],
    // Samedi, 8 h – 12 h : la règle du centre (Sadik).
    devoirs: {
      3: 'Maths', 4: 'Français', 5: 'Physique', 6: 'SI-Info', 7: 'Maths', 8: 'Physique',
      11: 'Maths', 12: 'Français', 13: 'SI-Info', 14: 'Physique',
      17: 'Maths', 18: 'Français', 19: 'Physique', 20: 'SI-Info', 21: 'Maths', 22: 'Français',
      24: 'Physique', 25: 'Langues', 26: 'Chimie',
      32: 'Maths', 33: 'Français', 34: 'Physique', 35: 'SI-Info', 36: 'Maths', 37: 'Français',
      39: 'Physique', 40: 'Langues', 41: 'Chimie'
    },
    // Deux devoirs que le planning place un **vendredi** : leur samedi est
    // déjà pris par un autre. Suivre la règle du samedi les ferait entrer en
    // collision, et le PDF fait foi sur ce point-là.
    devoirsVendredi: { 8: 'Chimie', 13: 'Chimie' },
    // Le document nomme la semaine du concours blanc, et le découpe en
    // écrites puis orales sans qu'on puisse dater la frontière.
    concoursBlancs: { 28: 'T2', 44: 'T3' },
    // « CONSEIL DE CLASSE T1 » est un commentaire de semaine, pas un créneau.
    conseils: { 15: 'T1', 30: 'T2', 45: 'T3' }
  },
  {
    nom: 'MP',
    classes: ['MP*', 'MP1', 'MP2'],
    vacances: [9, 16, 23],
    concentrations: [13, 27],
    devoirs: {
      3: 'Maths', 4: 'Français', 5: 'Physique', 6: 'SI-Info', 7: 'Maths', 8: 'Physique',
      11: 'Maths', 12: 'Physique',
      17: 'Maths', 18: 'Français', 19: 'Physique', 20: 'SI-Info', 21: 'Maths', 22: 'Français',
      24: 'Physique', 25: 'Langues', 26: 'Chimie'
    },
    devoirsVendredi: { 8: 'Chimie', 10: 'Français' },
    concoursBlancs: { 14: 'T1', 28: 'T2' },
    conseils: { 15: 'T1', 30: 'T2' }
  }
];

/**
 * Du nom qu'écrit le planning à l'identifiant du centre.
 *
 * **Ce qui n'y figure pas reste sans matière**, et c'est voulu. « SI-Info »
 * et « Langues » désignent chacun deux matières du centre sans dire laquelle ;
 * les départager demande de savoir ce que le centre fait cette année-là. Cela
 * se décide à l'écran, par le staff, sur l'événement — pas dans ce fichier,
 * où ce serait une règle inventée qu'aucune donnée ne soutient.
 */
const MATIERES = {
  Maths: 'mathematiques',
  Français: 'francais',
  Physique: 'physique',
  Chimie: 'chimie'
};

/**
 * **Les DS d'un planning, datés et rapportés à une matière quand elle se
 * lit.**
 *
 * Un seul endroit pour cette lecture : le script qui pose le planning et celui
 * qui reprend la matière doivent tomber sur la même réponse, sans quoi l'un
 * des deux rangerait des notes dans la mauvaise colonne de bulletin.
 *
 * `matiereId` vaut `null` quand le planning nomme sans trancher. Le laisser
 * vide fait apparaître le DS dans l'agenda sans sa matière, et la publication
 * le refuse jusqu'à ce qu'on la pose : le manque se voit, et il se répare là
 * où quelqu'un sait.
 */
function devoirsDuPlanning(planning) {
  return [
    ...Object.entries(planning.devoirs).map(([s, nom]) => ({
      jour: jourDe(Number(s), SAMEDI),
      nom
    })),
    ...Object.entries(planning.devoirsVendredi ?? {}).map(([s, nom]) => ({
      jour: jourDe(Number(s), VENDREDI),
      nom
    }))
  ]
    .sort((a, b) => a.jour.localeCompare(b.jour))
    .map((ds) => ({ ...ds, matiereId: MATIERES[ds.nom] ?? null }));
}

export {
  ANNEE,
  SEMAINE_1,
  jourDecale,
  lundiDe,
  jourDe,
  SAMEDI,
  VENDREDI,
  PLANNINGS,
  MATIERES,
  devoirsDuPlanning
};
