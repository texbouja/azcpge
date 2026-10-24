import { jourDecale, joursEcartes, rangDuJour, type JourRrule } from '@/lib/sis/recurrence';

/**
 * **Réaménager une règle pour une période seulement** (Sadik, 24 oct.) — une
 * semaine où le cours change de jour, d'heure ou de salle, sans toucher au
 * reste de l'année. C'est le « cet événement seulement » des calendriers.
 *
 * Chaque séance de la règle tombée dans la période prend le jour (dans sa
 * semaine), les heures et la salle voulus, et **se détache** de la règle ;
 * son jour d'origine entre dans les dates écartées de la règle, pour qu'une
 * correction de toute la série ne la recrée jamais à côté. Une séance dont
 * l'appel est fait ne bouge pas : l'histoire l'emporte.
 */
const JOURS: readonly JourRrule[] = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];

export interface SeanceDeLaRegle {
  id: string;
  /** `AAAA-MM-JJ HH:MM:SS`, murale. */
  debut: string;
  appelFait: boolean;
}

export interface Reamenagement {
  /** Les séances déplacées : leur nouveau début et leur nouvelle fin, murales. */
  deplacees: Array<{ id: string; debut: string; fin: string }>;
  /** Les séances de la période laissées telles quelles (appel fait). */
  gardees: number;
  /** Les dates écartées de la règle, une fois la période retirée de la série. */
  exdates: string | null;
}

export function reamenager(
  seances: SeanceDeLaRegle[],
  periode: { du: string; au: string },
  voulu: { jour: JourRrule; heureDebut: string; heureFin: string },
  exdatesAvant: string | null
): Reamenagement {
  const dansLaPeriode = seances.filter((s) => s.debut.slice(0, 10) >= periode.du && s.debut.slice(0, 10) <= periode.au);
  const aDeplacer = dansLaPeriode.filter((s) => !s.appelFait);
  const ecartes = joursEcartes(exdatesAvant);
  const deplacees = aDeplacer.map((s) => {
    const jour = s.debut.slice(0, 10);
    const lundi = jourDecale(jour, -rangDuJour(jour));
    const nouveau = jourDecale(lundi, JOURS.indexOf(voulu.jour));
    ecartes.add(jour);
    return { id: s.id, debut: `${nouveau} ${voulu.heureDebut}:00`, fin: `${nouveau} ${voulu.heureFin}:00` };
  });
  return {
    deplacees,
    gardees: dansLaPeriode.length - aDeplacer.length,
    exdates: ecartes.size ? [...ecartes].sort().join(',') : null
  };
}
