/**
 * **Filtrer le colloscope** par matière et par colleur (chantier 0.22,
 * lot 3.1). Une ligne reste si l'un de ses créneaux répond aux deux filtres ;
 * dans une ligne gardée, un créneau répond ou non. Pur.
 */
export interface Filtre {
  /** Vide : toutes les matières. */
  matiereId: string;
  /** Vide : tous ; `-` : les créneaux sans colleur (`A DEF`). */
  colleurId: string;
}

export const SANS_COLLEUR = '-';

export function repond(c: { matiereId: string; colleurId: string | null }, f: Filtre): boolean {
  if (f.matiereId && c.matiereId !== f.matiereId) return false;
  if (!f.colleurId) return true;
  return f.colleurId === SANS_COLLEUR ? c.colleurId === null : c.colleurId === f.colleurId;
}

export function lignesFiltrees<L extends { creneaux: Array<{ matiereId: string; colleurId: string | null }> }>(lignes: L[], f: Filtre): L[] {
  if (!f.matiereId && !f.colleurId) return lignes;
  return lignes.filter((l) => l.creneaux.some((c) => repond(c, f)));
}
