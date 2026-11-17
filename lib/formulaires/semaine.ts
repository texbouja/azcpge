/** La duplication d'un formulaire (chantier 0.68) : la semaine suivante. */

/**
 * Une heure murale (`AAAA-MM-JJTHH:MM`) sept jours plus tard — un calcul de
 * calendrier, sans fuseau : l'heure murale reste la même.
 */
export function plusUneSemaine(mural: string | null): string | null {
  const m = mural ? /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(mural) : null;
  if (!m) return null;
  const jour = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + 7));
  return `${jour.toISOString().slice(0, 10)}T${m[4]}:${m[5]}`;
}
