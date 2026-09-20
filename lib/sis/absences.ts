import { delaiEcoule, minutesAvantEcheance } from '@/lib/sis/horloge';

/**
 * **La vie d'une absence — constatée, puis justifiée ou non.**
 *
 * Trois états, et le troisième ne s'écrit nulle part :
 *
 * - **constatée** — un professeur l'a relevée, personne n'a encore tranché ;
 * - **justifiée** — la scolarité a reçu un motif et l'a enregistré ;
 * - **non justifiée** — le délai du règlement est passé sans justification.
 *
 * **Le dernier est un verdict, pas une colonne.** Une absence reste
 * `constatee` en base ; « non justifiée » se calcule en comparant l'heure de
 * fin de la séance, augmentée du délai, à maintenant. Écrire cet état en base
 * demanderait une tâche périodique, qui se planterait un dimanche sans que
 * personne le voie — et il faudrait la repasser sur toute l'année le jour où
 * le centre change son délai.
 *
 * **Conséquence assumée** : allonger le délai fait **revenir** dans la pile
 * des absences qui en étaient sorties. C'est voulu — le délai est une règle du
 * centre, pas un interrupteur — mais cela veut dire qu'on ne le change pas à
 * la légère en cours d'année.
 */

/** L'état d'une absence, tel que les écrans le montrent. */
export type EtatAbsence = 'a_justifier' | 'justifiee' | 'non_justifiee';

export interface AbsenceALire {
  /** `constatee` | `justifiee`, tel qu'il est en base. */
  etat: string;
  /** La fin de la séance manquée, en heure murale. */
  finDeSeance: string;
}

/**
 * L'état d'une absence à cet instant.
 *
 * `maintenant` et `fuseau` se passent tous deux, et c'est la même raison :
 * une fonction qui lit l'horloge de la machine ne s'éprouve pas, et une
 * fonction qui devine le fuseau se trompe deux fois par an.
 */
export function etatDeLAbsence(
  absence: AbsenceALire,
  fuseau: string,
  delaiHeures: number,
  maintenant: Date
): EtatAbsence {
  if (absence.etat === 'justifiee') return 'justifiee';

  return delaiEcoule(absence.finDeSeance, fuseau, delaiHeures, maintenant)
    ? 'non_justifiee'
    : 'a_justifier';
}

/**
 * Ce qu'il reste pour justifier, en minutes — `null` quand la question ne se
 * pose plus.
 *
 * L'écran s'en sert pour dire l'urgence : une absence qui sort de la pile dans
 * deux heures ne se traite pas comme une qui en sort dans deux jours.
 */
export function resteAJustifier(
  absence: AbsenceALire,
  fuseau: string,
  delaiHeures: number,
  maintenant: Date
): number | null {
  if (etatDeLAbsence(absence, fuseau, delaiHeures, maintenant) !== 'a_justifier') return null;

  return minutesAvantEcheance(absence.finDeSeance, fuseau, delaiHeures, maintenant);
}

/** Ce qu'un récapitulatif compte pour une personne. */
export interface Comptes {
  justifiees: number;
  nonJustifiees: number;
  /** Encore dans le délai : ni l'une ni l'autre, et c'est une information. */
  aJustifier: number;
}

/**
 * Les comptes d'une série d'absences.
 *
 * **Les trois nombres sont rendus séparément.** Replier « à justifier » sur
 * « non justifiées » ferait compter contre un élève une absence d'hier dont
 * le justificatif est peut-être dans le sac de son père.
 */
export function compter(
  absences: readonly AbsenceALire[],
  fuseau: string,
  delaiHeures: number,
  maintenant: Date
): Comptes {
  const comptes: Comptes = { justifiees: 0, nonJustifiees: 0, aJustifier: 0 };

  for (const absence of absences) {
    const etat = etatDeLAbsence(absence, fuseau, delaiHeures, maintenant);

    if (etat === 'justifiee') comptes.justifiees += 1;
    else if (etat === 'non_justifiee') comptes.nonJustifiees += 1;
    else comptes.aJustifier += 1;
  }

  return comptes;
}

/** Les périodes qu'un récapitulatif sait regarder. */
export const ETENDUES = ['mois', 'trimestre', 'annee'] as const;
export type Etendue = (typeof ETENDUES)[number];

export function estUneEtendue(valeur: string): valeur is Etendue {
  return (ETENDUES as readonly string[]).includes(valeur);
}

export interface Bornes {
  du: string;
  au: string;
}

export class EtendueIntrouvable extends Error {
  constructor(
    message: string,
    readonly code: string
  ) {
    super(message);
    this.name = 'EtendueIntrouvable';
  }
}

/**
 * Les bornes d'un récapitulatif, en dates murales.
 *
 * **Le trimestre vient de l'agenda**, jamais d'un calcul : le centre découpe
 * son année comme il l'entend, et deviner « septembre à décembre » donnerait
 * un récapitulatif juste trois fois sur quatre. Celui qui contient le jour
 * regardé fait foi ; s'il n'y en a pas, on le dit.
 *
 * `aujourdhui` est une date murale du centre — obtenue par `jourDuCentre`,
 * jamais par l'horloge de la machine.
 */
export function bornesDuRecapitulatif(
  etendue: Etendue,
  aujourdhui: string,
  annee: { du: string; au: string },
  trimestres: readonly Bornes[]
): Bornes {
  if (etendue === 'annee') return annee;

  if (etendue === 'mois') {
    const mois = aujourdhui.slice(0, 7);
    // Le dernier jour se lit du mois suivant, à rebours d'un jour — pas de
    // table des longueurs, pas d'année bissextile à se rappeler.
    const [a, m] = mois.split('-').map(Number);
    const finDuMois = new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10);

    return { du: `${mois}-01`, au: finDuMois };
  }

  const courant = trimestres.find((t) => t.du <= aujourdhui && aujourdhui <= t.au);

  if (!courant) {
    throw new EtendueIntrouvable(
      'Aucun trimestre du centre ne contient ce jour.',
      'trimestre_introuvable'
    );
  }

  return courant;
}
