/**
 * **Le rappel d'appel — qui le mérite, et qui ne le mérite pas.**
 *
 * Trente minutes après le début d'une séance dont l'appel n'est pas fait,
 * celui qui la tient reçoit un mail (sous-chantier 0.04.2, lot 1).
 *
 * **Pur, et c'est ce qui le rend éprouvable.** Ni horloge de machine ni
 * fuseau emprunté : `maintenant` et `fuseau` se passent en argument, comme
 * partout ailleurs dans l'horloge du centre. Une fonction qui lit l'heure de
 * la machine ne s'éprouve pas, et celle du couloir ne change pas de jour en
 * même temps que celle de Rabat.
 *
 * **Pourquoi un rappel conditionnel et pas une alarme de calendrier.** Le
 * serveur sait envoyer une alarme (`CalendarAlarm`), mais elle part à un
 * décalage fixe, inconditionnellement : elle ne peut pas savoir si l'appel a
 * été fait. C'est précisément ce que ce module décide.
 */
import { instantDeLHeureMurale } from '@/lib/sis/horloge';

/** Une séance telle que la base la rend, réduite à ce qui décide. */
export interface SeanceARappeler {
  id: string;
  /** L'heure murale du début — jamais un instant (règle des heures). */
  debut: string;
  /** Quand l'appel a été fait. `null` : il ne l'est pas. */
  appelLe: Date | null;
  /** Quand le rappel est parti. `null` : aucun n'est parti. */
  rappelAppelLe: Date | null;
  /** La fiche de qui tient la séance — remplaçant s'il y en a un. */
  destinataireId: string | null;
}

export type Ecart =
  | 'appel_fait'
  | 'rappel_deja_parti'
  | 'trop_tot'
  | 'trop_ancienne'
  | 'sans_destinataire';

export interface Verdict<T extends SeanceARappeler = SeanceARappeler> {
  /** Les séances retenues, telles qu'on les a données — leurs autres champs passent. */
  aRappeler: T[];
  /** Pourquoi chaque séance écartée l'a été — c'est ce qu'on lit en cherchant une panne. */
  ecartees: Array<{ id: string; motif: Ecart }>;
}

/**
 * **Les séances qui méritent un rappel, à cet instant.**
 *
 * Quatre raisons de ne rien envoyer, et elles se nomment :
 *
 * - `appel_fait` — il n'y a rien à rappeler ;
 * - `rappel_deja_parti` — **une seule fois par séance**. Un rappel qui revient
 *   toutes les cinq minutes devient un bruit qu'on filtre, et le jour où il
 *   compte, plus personne ne le lit ;
 * - `trop_tot` — le délai n'est pas écoulé. Rappeler à la minute où la séance
 *   commence reviendrait à réclamer l'appel avant que les élèves soient
 *   assis ;
 * - `trop_ancienne` — la séance est hors fenêtre. Un rappel sur le cours de
 *   la semaine dernière n'a plus d'objet, et sans cette borne la première
 *   exécution après une panne réveillerait d'un coup toute l'année ;
 * - `sans_destinataire` — personne n'est rattaché à cette séance. On ne
 *   devine pas : un mail envoyé au hasard est pire que pas de mail.
 *
 */
export function seancesARappeler<T extends SeanceARappeler>(
  seances: T[],
  {
    fuseau,
    delaiMinutes,
    fenetreHeures,
    maintenant
  }: { fuseau: string; delaiMinutes: number; fenetreHeures: number; maintenant: Date }
): Verdict<T> {
  const aRappeler: T[] = [];
  const ecartees: Verdict['ecartees'] = [];

  for (const s of seances) {
    if (s.appelLe) {
      ecartees.push({ id: s.id, motif: 'appel_fait' });
      continue;
    }

    if (s.rappelAppelLe) {
      ecartees.push({ id: s.id, motif: 'rappel_deja_parti' });
      continue;
    }

    const debut = instantDeLHeureMurale(s.debut, fuseau).getTime();
    const ecoule = maintenant.getTime() - debut;

    if (ecoule < delaiMinutes * 60000) {
      ecartees.push({ id: s.id, motif: 'trop_tot' });
      continue;
    }

    if (ecoule > fenetreHeures * 3600000) {
      ecartees.push({ id: s.id, motif: 'trop_ancienne' });
      continue;
    }

    if (!s.destinataireId) {
      ecartees.push({ id: s.id, motif: 'sans_destinataire' });
      continue;
    }

    aRappeler.push(s);
  }

  return { aRappeler, ecartees };
}
