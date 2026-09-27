/**
 * **Une séance vue depuis un calendrier.**
 *
 * L'emploi du temps est la vérité du centre ; le calendrier du groupe en est
 * la copie que les téléphones savent lire. Ce module ne fait que la
 * traduction — aucun appel, aucune décision d'accès : il dit à quoi ressemble
 * une séance en JSCalendar, et ce qui sépare ce qui est en ligne de ce qui
 * devrait y être.
 *
 * **L'heure reste murale jusqu'au bout.** JSCalendar sait dire « huit heures,
 * sans dire où » : `start` est une date-heure locale et `timeZone` vaut
 * `null`. C'est exactement ce que porte la base, et c'est la seule forme qui
 * traverse un changement d'heure sans bouger. Fabriquer un instant ici — même
 * une fois, même « juste pour la durée » — rendrait l'année dans le fuseau de
 * la machine qui a poussé.
 */

import { estUneNature, MOT_DE_LA_NATURE } from '@/lib/sis/natures';

/**
 * Le préfixe qui marque nos événements. Un calendrier de groupe peut porter
 * autre chose — une réunion posée à la main par un professeur ; ce qui ne
 * porte pas ce préfixe ne nous appartient pas et ne se détruit jamais.
 */
export const PREFIXE_UID = 'azcpge-seance-';

export function uidDeSeance(seanceId: string): string {
  return `${PREFIXE_UID}${seanceId}`;
}

export class SeanceIntraduisible extends Error {
  constructor(
    message: string,
    /** Le nom du défaut, tel que l'écran le dira. */
    readonly code: string
  ) {
    super(message);
    this.name = 'SeanceIntraduisible';
  }
}

export interface SeanceAPousser {
  id: string;
  /** `cours`, `td`, `tp`, `preparation`. */
  type: string;
  /** `AAAA-MM-JJ HH:MM:SS`, murale. */
  debut: string;
  fin: string;
  salle: string | null;
  groupe: string | null;
  matiere: string | null;
  /** Le libellé de la période dont la séance descend — vacances, concours. */
  libellePeriode: string | null;
  /** Le colleur d'une colle, par son nom (0.22). */
  colleur?: string | null;
}

const minutesDe = (mural: string): number =>
  Number(mural.slice(11, 13)) * 60 + Number(mural.slice(14, 16));

/**
 * La durée d'une séance, en ISO 8601, par arithmétique sur les chiffres de
 * l'heure — jamais par différence de deux instants.
 *
 * **Une séance ne franchit pas minuit.** Aucune n'en a besoin, et l'admettre
 * demanderait de compter des jours, donc de fabriquer des dates. Le cas se
 * refuse en se nommant plutôt que de s'arrondir.
 */
export function dureeIso(debut: string, fin: string): string {
  if (debut.slice(0, 10) !== fin.slice(0, 10)) {
    throw new SeanceIntraduisible('Une séance qui franchit minuit ne se pousse pas.', 'seance_a_cheval');
  }

  const total = minutesDe(fin) - minutesDe(debut);

  if (total <= 0) {
    throw new SeanceIntraduisible('La fin de la séance précède son début.', 'heures_inversees');
  }

  const heures = Math.floor(total / 60);
  const reste = total % 60;

  return `PT${heures > 0 ? `${heures}H` : ''}${reste > 0 ? `${reste}M` : ''}`;
}

/**
 * Le titre d'un événement : ce qui a lieu, et pour qui.
 *
 * La classe n'y figure pas — le calendrier **est** celui de la classe, et la
 * répéter sur quatre cents lignes ne renseignerait personne.
 */
export function titreDeSeance(s: SeanceAPousser): string {
  // Le mot français, parce que ce titre se lit dans l'agenda d'un téléphone.
  const nature = estUneNature(s.type) ? MOT_DE_LA_NATURE[s.type] : s.type;
  const quoi = s.matiere ? (s.type === 'cours' ? s.matiere : `${s.matiere} (${nature})`) : (s.libellePeriode ?? nature);

  const pour = s.groupe ? `${quoi} — ${s.groupe}` : quoi;
  // Une colle se lit par qui interroge : le calendrier de la classe les
  // porte toutes, un groupe cherche la sienne.
  return s.colleur ? `${pour} · ${s.colleur}` : pour;
}

/** Ce qu'on écrit dans le calendrier, moins le calendrier lui-même. */
export interface CorpsEvenement {
  '@type': 'Event';
  uid: string;
  title: string;
  /** `AAAA-MM-JJTHH:MM:SS` — locale, sans décalage. */
  start: string;
  duration: string;
  /** **Toujours `null`** : l'heure est murale, elle n'appartient à aucun fuseau. */
  timeZone: null;
  showWithoutTime: false;
  locations?: Record<string, { '@type': 'Location'; name: string }> | null;
}

export function evenementDeSeance(s: SeanceAPousser): CorpsEvenement {
  return {
    '@type': 'Event',
    uid: uidDeSeance(s.id),
    title: titreDeSeance(s),
    start: `${s.debut.slice(0, 10)}T${s.debut.slice(11, 19)}`,
    duration: dureeIso(s.debut, s.fin),
    timeZone: null,
    showWithoutTime: false,
    locations: s.salle ? { salle: { '@type': 'Location', name: s.salle } } : null
  };
}

/** Ce que le calendrier porte déjà, tel que `CalendarEvent/get` le rend. */
export interface EvenementEnLigne {
  id: string;
  uid?: string | null;
  title?: string | null;
  start?: string | null;
  duration?: string | null;
  locations?: Record<string, { name?: string | null }> | null;
}

export interface Ecart {
  /** Les séances absentes du calendrier, par clé de création. */
  aCreer: CorpsEvenement[];
  /** Les événements dont un champ a bougé — identifiant en ligne, et le neuf. */
  aCorriger: Array<{ id: string; corps: CorpsEvenement }>;
  /** Les nôtres qui ne correspondent plus à aucune séance. */
  aRetirer: string[];
}

const salleDe = (e: EvenementEnLigne): string | null =>
  Object.values(e.locations ?? {})[0]?.name?.trim() || null;

/**
 * Ce qui sépare le calendrier de l'emploi du temps.
 *
 * **Le retrait ne regarde que ce que nous avons posé.** Un calendrier de
 * groupe n'est pas à nous : un professeur peut y avoir mis une réunion, et
 * une synchronisation qui fait le ménage effacerait son travail. Seuls les
 * événements portant notre préfixe entrent dans le compte.
 *
 * **Ce qui n'a pas bougé ne se réécrit pas.** Chaque écriture fait sonner les
 * téléphones abonnés ; republier quatre cents séances identiques pour en
 * corriger une n'est pas une inefficacité, c'est du bruit envoyé à deux cents
 * personnes.
 */
export function comparer(enLigne: EvenementEnLigne[], voulues: SeanceAPousser[]): Ecart {
  const notres = new Map<string, EvenementEnLigne>();

  for (const e of enLigne) {
    if (e.uid?.startsWith(PREFIXE_UID)) notres.set(e.uid, e);
  }

  const ecart: Ecart = { aCreer: [], aCorriger: [], aRetirer: [] };
  const gardes = new Set<string>();

  for (const s of voulues) {
    const corps = evenementDeSeance(s);
    const deja = notres.get(corps.uid);

    gardes.add(corps.uid);

    if (!deja) {
      ecart.aCreer.push(corps);
      continue;
    }

    const salleVoulue = s.salle?.trim() || null;

    if (
      (deja.title ?? null) !== corps.title ||
      (deja.start ?? null) !== corps.start ||
      (deja.duration ?? null) !== corps.duration ||
      salleDe(deja) !== salleVoulue
    ) {
      ecart.aCorriger.push({ id: deja.id, corps });
    }
  }

  for (const [uid, e] of notres) {
    if (!gardes.has(uid)) ecart.aRetirer.push(e.id);
  }

  return ecart;
}

/**
 * Les bornes de l'année scolaire, telles que le centre la nomme
 * (« 2026-2027 » : de septembre à août).
 */
export function bornesDeLAnnee(annee: string): { du: string; au: string } {
  const [debut, fin] = annee.split('-');

  if (!/^\d{4}$/.test(debut ?? '') || !/^\d{4}$/.test(fin ?? '')) {
    throw new SeanceIntraduisible(`« ${annee} » n'est pas une année scolaire.`, 'annee_illisible');
  }

  return { du: `${debut}-09-01`, au: `${fin}-08-31` };
}
