/**
 * **Les séances simultanées se partagent la largeur.**
 *
 * Une classe dédoublée en TP a deux séances à la même heure — G1 en physique,
 * G2 en informatique. Empilées au même endroit, leurs textes se superposent et
 * aucune des deux ne se lit. On les range donc en colonnes, comme le fait le
 * module Calendrier : chaque groupe de séances qui se chevauchent est découpé
 * en autant de colonnes qu'il en faut, et une colonne se réutilise dès qu'elle
 * se libère.
 *
 * **Les heures restent murales** : on compte des minutes depuis minuit, prises
 * au caractère dans la chaîne. Aucun instant n'est fabriqué ici.
 */

/** `2026-09-16 14:00:00` → 840. */
export function minutesDeLHeure(mural: string): number {
  return Number(mural.slice(11, 13)) * 60 + Number(mural.slice(14, 16));
}

export interface Place<T> {
  seance: T;
  /** Le rang de la colonne, à partir de zéro. */
  colonne: number;
  /** Combien de colonnes se partagent la largeur à cet endroit. */
  colonnes: number;
}

export function enColonnes<T extends { debut: string; fin: string }>(duJour: T[]): Array<Place<T>> {
  const triees = [...duJour].sort((a, b) => minutesDeLHeure(a.debut) - minutesDeLHeure(b.debut));
  const place: Array<Place<T>> = [];

  let groupe: T[] = [];
  let finDuGroupe = -1;

  const vider = () => {
    const colonnes: T[][] = [];

    for (const s of groupe) {
      // La première colonne dont la dernière séance est finie. Une séance qui
      // commence quand l'autre finit ne la chevauche pas.
      const libre = colonnes.findIndex((col) => minutesDeLHeure(col[col.length - 1].fin) <= minutesDeLHeure(s.debut));

      if (libre === -1) colonnes.push([s]);
      else colonnes[libre].push(s);
    }

    for (const [i, col] of colonnes.entries()) {
      for (const s of col) place.push({ seance: s, colonne: i, colonnes: colonnes.length });
    }

    groupe = [];
    finDuGroupe = -1;
  };

  for (const s of triees) {
    if (groupe.length > 0 && minutesDeLHeure(s.debut) >= finDuGroupe) vider();
    groupe.push(s);
    finDuGroupe = Math.max(finDuGroupe, minutesDeLHeure(s.fin));
  }

  if (groupe.length > 0) vider();

  return place;
}
