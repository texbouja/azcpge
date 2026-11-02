/**
 * **Les colles de l'élève dans Mes tâches** (chantier 0.29.3) — Sadik,
 * 2 nov. 2026 : l'élève y voit ses colles de la semaine. Lues par
 * `collesDeLEleve`, la lecture de son écran *Colles* : une seule règle.
 *
 * Le statut se lit à l'heure murale du centre : à venir avant la colle,
 * ouverte pendant, terminée après. Pur.
 */
import type { ColleDeLEleve } from '@/lib/lms/colles';
import type { Statut, TacheDue } from '@/lib/taches-dues/liste';

/** `AAAA-MM-JJ HH:MM`, quelle que soit la forme lue en base. */
const minute = (instant: string) => instant.replace('T', ' ').slice(0, 16);

export function tachesDesColles(colles: Pick<ColleDeLEleve, 'id' | 'debut' | 'fin' | 'matiere' | 'salle' | 'colleur'>[], mur: string): TacheDue[] {
  const maintenant = minute(mur);
  return colles.map((c) => {
    const debut = minute(c.debut);
    const fin = minute(c.fin);
    const statut: Statut = maintenant < debut ? 'a_venir' : maintenant >= fin ? 'terminee' : 'ouverte';
    return {
      genre: 'colle',
      cle: `colle:${c.id}`,
      jour: debut.slice(0, 10),
      heure: debut.slice(11, 16),
      classe: null,
      matiere: c.matiere,
      nombre: null,
      lien: '/sis/mes-colles',
      statut,
      salle: c.salle,
      colleur: c.colleur
    };
  });
}
