/**
 * **Ce qui est échu** (chantier 0.10.6) — pur. Toutes les heures sont
 * murales, `AAAA-MM-JJ HH:MM`, dans le fuseau du centre.
 */
import { jourDecale } from '@/lib/sis/recurrence';

/** La dernière occurrence d'une heure quotidienne, à cet instant mural. */
export function derniereOccurrence(chaqueJour: string, mur: string): string {
  const jour = mur.slice(0, 10);
  return `${mur.slice(11, 16) >= chaqueJour ? jour : jourDecale(jour, -1)} ${chaqueJour}`;
}

/**
 * Échue si sa dernière occurrence est passée et que son dernier passage la
 * précède — ou s'il n'y en a jamais eu. Une panne de trois jours ne la fait
 * passer qu'une fois.
 */
export function estEchue(chaqueJour: string, dernierPassage: string | null, mur: string): boolean {
  return dernierPassage === null || dernierPassage < derniereOccurrence(chaqueJour, mur);
}
