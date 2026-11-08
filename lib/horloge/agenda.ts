/**
 * **L'agenda de l'horloge** (chantier 0.10.6) — les actions que personne ne
 * déclenche, à leur heure murale du centre, chaque jour. Le métronome de la
 * machine (`azcpge-horloge`) frappe toutes les cinq minutes ; l'horloge
 * (`battre`) fait passer ce qui est échu.
 *
 * Une échéance qui ne fait que changer un état n'a rien à faire ici : elle
 * est une règle, évaluée à la lecture et à l'écriture.
 */
import { corbeille } from '@/lib/taches/corbeille';
import type { ContexteDeTache } from '@/lib/taches/contexte';
import { reconcilier } from '@/lib/identite/copie-des-roles';
import { alignerLesPlafonds } from '@/lib/taches/plafonds';
import { programmesDansFichiers } from '@/lib/taches/programmes-dans-fichiers';
import { temoignagesDansFichiers } from '@/lib/taches/temoignages-dans-fichiers';
import { sujetsDansFichiers } from '@/lib/taches/sujets-dans-fichiers';
import { tipeDossiers } from '@/lib/taches/tipe-dossiers';
import { correctifsDesGroupes, emploisDuTemps, republierLesCalendriers } from '@/lib/taches/calendriers';
import { partages } from '@/lib/taches/partages';

export interface TacheDeLHorloge {
  nom: string;
  /** Heure murale du centre, `HH:MM`. */
  chaqueJour: string;
  executer: (ctx: ContexteDeTache) => Promise<number>;
}

export const AGENDA: TacheDeLHorloge[] = [
  // La copie des rôles dans Stalwart, rétablie pour tous (0.15, lot 10).
  { nom: 'roles', chaqueJour: '03:30', executer: (ctx) => reconcilier(ctx.journal, ctx.pourDeVrai) },
  // Les plafonds de Stalwart, alignés sur le statut (0.10.4).
  { nom: 'plafonds', chaqueJour: '03:45', executer: alignerLesPlafonds },
  // Les programmes officiels dans Files : le texte du corpus, les promotions nouvelles (0.38).
  { nom: 'programmes', chaqueJour: '04:00', executer: programmesDansFichiers },
  // Les témoignages des oraux dans Files : le partage, aux promotions nouvelles (0.39, 0.62).
  { nom: 'temoignages', chaqueJour: '04:15', executer: temoignagesDansFichiers },
  // Les sujets de concours : la racine dans Files et son partage, les promotions nouvelles (0.64).
  { nom: 'sujets', chaqueJour: '04:30', executer: sujetsDansFichiers },
  // Les dossiers TIPE des élèves : le partage que l'encadrement dit (0.90).
  { nom: 'tipe-dossiers', chaqueJour: '04:45', executer: tipeDossiers },
  // Les calendriers de classe (0.03.7) : republiés, en filet sous la republication des gestes.
  { nom: 'calendriers', chaqueJour: '05:00', executer: republierLesCalendriers },
  // Les calendriers de chacun (0.03.8) : les correctifs des groupes, l'emploi du temps des professeurs.
  { nom: 'correctifs', chaqueJour: '05:10', executer: correctifsDesGroupes },
  { nom: 'emplois-du-temps', chaqueJour: '05:25', executer: emploisDuTemps },
  // Les partages du Drive du centre, comparés à leurs règles ; ce qui manque se répare, rien ne se retire (0.42, lot 6).
  { nom: 'partages', chaqueJour: '05:40', executer: partages },
  // La corbeille des publications : au terme, le dossier se range à part (0.42, lot 8).
  { nom: 'corbeille', chaqueJour: '05:50', executer: corbeille }
];
