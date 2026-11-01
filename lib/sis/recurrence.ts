/**
 * **Une règle engendre des séances** — et c'est le seul endroit qui le fasse.
 *
 * *Repris de cpgesis (`packages/acces/src/recurrence.ts`) au chantier 0.03,
 * relu ligne à ligne : il ne dépend de rien, ne suppose aucun fuseau, et sa
 * prudence — refuser ce qu'il ne sait pas faire — est exactement ce qu'on lui
 * demande ici. Le réécrire n'aurait produit qu'une seconde version à tenir.*
 *
 * `regles_seance` porte la règle ; `seances` porte ce qui existe. La
 * distinction vient de /opt/mpstar et elle est juste : *« a rule generates
 * séances; the séances are what exist »*. L'import s'en passait, parce que
 * mpstar livrait les deux. L'édition ne le peut pas : une règle saisie à l'écran
 * — « physique, ECS1, mardi 8 h, toutes les semaines » — doit donner les trente
 * séances que l'appel, le bulletin et l'agenda du téléphone iront chercher.
 *
 * ## Ce que cette fonction n'est pas
 *
 * **Ce n'est pas un moteur RFC 5545**, et le prétendre serait mentir. La RFC
 * décrit `BYSETPOS`, `BYMONTHDAY`, `WKST`, les fréquences mensuelles et
 * annuelles, les intervalles — rien de quoi un emploi du temps de classe n'a
 * jamais eu l'usage. Les 133 règles reprises de mpstar ont **toutes** la même
 * forme, sans exception : `FREQ=WEEKLY;BYDAY=<jour>;UNTIL=<date>`.
 *
 * Écrire un moteur complet pour n'en exercer qu'une branche aurait produit du
 * code que rien ne vérifie. Cette fonction lit donc cette forme-là, et **refuse
 * bruyamment** tout le reste — un refus qui nomme la règle vaut mieux qu'une
 * expansion silencieusement fausse, qui se découvrirait à la première feuille
 * d'appel vide.
 *
 * ## Les heures ne deviennent jamais des instants
 *
 * Tout se calcule en arithmétique de calendrier : `Date.UTC` pour construire,
 * `toISOString` pour relire, et la date ressort telle qu'elle est entrée. Aucun
 * fuseau n'y entre — ni celui de la machine, ni celui du centre. Le Maroc revient
 * au GMT le 20 septembre 2026, et une série engendrée à travers cette date ne
 * doit pas y perdre ou gagner une heure.
 */

/** Les jours de la RFC, dans l'ordre où `getUTCDay` les rend à partir du lundi. */
export const JOURS_RRULE = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'] as const;

export type JourRrule = (typeof JOURS_RRULE)[number];

export class RecurrenceIncomprise extends Error {
  constructor(rrule: string, raison: string) {
    super(`récurrence incomprise — ${raison} : « ${rrule} »`);
    this.name = 'RecurrenceIncomprise';
  }
}

export interface RegleRecurrente {
  /** Le premier jour envisagé de la série, `YYYY-MM-DD`. */
  debutLe: string;
  /** `HH:MM`, murales. */
  heureDebut: string;
  heureFin: string;
  /** `FREQ=WEEKLY;BYDAY=TU;UNTIL=20270314`. */
  rrule: string;
  /**
   * Les jours retirés de la série — vacances, jour férié.
   *
   * Deux écritures sont admises, et ce n'est pas une complaisance : la colonne
   * a été documentée « séparées par des virgules » et **remplie** par l'import
   * avec le tableau JSON que mpstar livrait. Les 133 règles en base portent donc
   * la seconde forme. Refuser celle qui existe pour honorer celle qui était
   * écrite aurait cassé l'édition de tout ce qui a été importé.
   */
  exdates?: string | null;
}

/** `'2026-09-07'` → le rang du jour, lundi valant zéro. */
export function rangDuJour(jour: string): number {
  const [annee = 0, mois = 1, quantieme = 1] = jour.split('-').map(Number);
  const dimancheZero = new Date(Date.UTC(annee, mois - 1, quantieme)).getUTCDay();

  return (dimancheZero + 6) % 7;
}

/** Le jour décalé de `jours`, en `YYYY-MM-DD`. Arithmétique pure, aucun instant. */
export function jourDecale(jour: string, jours: number): string {
  const [annee = 0, mois = 1, quantieme = 1] = jour.split('-').map(Number);

  return new Date(Date.UTC(annee, mois - 1, quantieme + jours)).toISOString().slice(0, 10);
}

/** Les jours écartés, quelle que soit l'écriture de la colonne. */
export function joursEcartes(exdates: string | null | undefined): Set<string> {
  if (!exdates) return new Set();

  const brut = exdates.trim();

  if (brut.startsWith('[')) {
    try {
      const lus: unknown = JSON.parse(brut);

      if (Array.isArray(lus)) return new Set(lus.map((x) => String(x).slice(0, 10)));
    } catch {
      /* Une colonne illisible n'écarte rien — la série entière vaut mieux qu'un
       * trou muet, et le défaut se voit alors à l'écran. */
      return new Set();
    }
  }

  return new Set(
    brut
      .split(',')
      .map((x) => x.trim().slice(0, 10))
      .filter(Boolean)
  );
}

/** Ce que la règle dit, une fois lue. */
export interface RecurrenceLue {
  jour: JourRrule;
  jusquAu: string;
}

/**
 * Lit `FREQ=WEEKLY;BYDAY=…;UNTIL=…`, et **refuse tout le reste**.
 *
 * `UNTIL` s'écrit `YYYYMMDD` dans les données reprises, et la RFC admet aussi
 * `YYYYMMDDTHHMMSSZ`. Seule la partie date est lue : une borne de fin qui
 * porterait un `Z` serait un instant, et la série s'arrêterait un jour plus tôt
 * ou plus tard selon l'endroit d'où on la regarde.
 */
export function lireLaRecurrence(rrule: string): RecurrenceLue {
  const parties = new Map(
    rrule
      .split(';')
      .map((morceau) => morceau.split('='))
      .filter((paire): paire is [string, string] => paire.length === 2)
      .map(([cle, valeur]) => [cle.toUpperCase().trim(), valeur.trim()])
  );

  if (parties.get('FREQ') !== 'WEEKLY') {
    throw new RecurrenceIncomprise(rrule, 'seul FREQ=WEEKLY est engendré');
  }

  if (parties.has('INTERVAL') && parties.get('INTERVAL') !== '1') {
    throw new RecurrenceIncomprise(rrule, 'une semaine sur deux n’est pas engendrée');
  }

  const jour = parties.get('BYDAY')?.toUpperCase();

  if (!jour || !JOURS_RRULE.includes(jour as JourRrule)) {
    throw new RecurrenceIncomprise(rrule, 'BYDAY doit nommer un seul jour');
  }

  const until = parties.get('UNTIL');

  if (!until || !/^\d{8}/.test(until)) {
    throw new RecurrenceIncomprise(rrule, 'UNTIL doit porter une date YYYYMMDD');
  }

  return {
    jour: jour as JourRrule,
    jusquAu: `${until.slice(0, 4)}-${until.slice(4, 6)}-${until.slice(6, 8)}`
  };
}

/** L'écriture inverse — ce que l'écran d'édition produit. */
export function ecrireLaRecurrence(jour: JourRrule, jusquAu: string): string {
  return `FREQ=WEEKLY;BYDAY=${jour};UNTIL=${jusquAu.replaceAll('-', '')}`;
}

export interface OccurrenceEngendree {
  /** `'2026-09-08 08:00:00'` — heure murale, jamais un instant. */
  debut: string;
  fin: string;
}

/**
 * Les occurrences d'une règle, des vacances retirées.
 *
 * La première occurrence est le premier jour **au bon jour de semaine à partir
 * de `debutLe`**, et non `debutLe` lui-même : une règle du mardi posée un
 * vendredi commence le mardi suivant. Sans ce recalage, la première séance
 * tomberait un vendredi et l'appel l'attendrait un mardi.
 *
 * La borne `UNTIL` est **incluse**, comme la RFC le veut.
 */
export function engendrerLesOccurrences(regle: RegleRecurrente): OccurrenceEngendree[] {
  const { jour, jusquAu } = lireLaRecurrence(regle.rrule);
  const ecartes = joursEcartes(regle.exdates);

  const vise = JOURS_RRULE.indexOf(jour);
  const depuis = rangDuJour(regle.debutLe);
  const premier = jourDecale(regle.debutLe, (vise - depuis + 7) % 7);

  const occurrences: OccurrenceEngendree[] = [];

  /*
   * Une borne dure, et elle n'est pas décorative : une `UNTIL` mal écrite — ou
   * une date lointaine saisie par distraction — engendrerait des centaines de
   * milliers de lignes avant que quiconque s'en aperçoive. Cinq cents semaines
   * font près de dix ans, soit bien au-delà de toute année scolaire.
   */
  const PLAFOND = 500;

  for (let courant = premier, tours = 0; courant <= jusquAu; courant = jourDecale(courant, 7)) {
    tours += 1;

    if (tours > PLAFOND) {
      throw new RecurrenceIncomprise(regle.rrule, `plus de ${PLAFOND} occurrences`);
    }

    if (ecartes.has(courant)) continue;

    occurrences.push({
      debut: `${courant} ${regle.heureDebut}:00`,
      fin: `${courant} ${regle.heureFin}:00`
    });
  }

  return occurrences;
}
