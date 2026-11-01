import { COMPORTEMENTS_PAR_DEFAUT, descendEnSeances, NATURES_SPECIALES, type Comportements } from '@/lib/sis/natures';
import { engendrerLesOccurrences, jourDecale } from '@/lib/sis/recurrence';

/**
 * **L'emploi du temps d'une classe, d'un seul calcul** (chantier 0.03.2).
 *
 * Les séances de ses règles, moins leurs dates écartées, moins les périodes
 * spéciales de la classe (vacances, concentrations, concours blancs) sauf
 * pour une règle qui les accepte, moins les créneaux qu'une période intégrée
 * remplace. Ce qui a servi — appel fait, cahier — et ce qui a été réaménagé
 * (détaché) reste, et son jour ne se repeuple pas.
 *
 * Le calcul compare à ce qui est en base et ne rend que la différence : une
 * séance qui ne change pas garde son identifiant — son appel, son cahier, son
 * événement de calendrier.
 */

/** Les natures de période pendant lesquelles une règle ne pose rien (`natures.ts`). */
export { NATURES_SPECIALES };

/**
 * **Une période qui prend le créneau des séances en place** : intégrée, qui
 * descend en séances, qui n'est pas une période spéciale, et qu'on n'a pas
 * dite « Ne pas remplacer ». Cours et colles s'y effacent pareillement.
 * Les natures, et ce qu'elles font, sont celles de la direction (0.03.10) ;
 * une nature qui *remplace* prend le créneau dès qu'elle est posée, sans
 * séance à elle.
 */
export const remplaceLesSeances = (p: { type: string; etat: string; remplace: boolean }, c: Comportements = COMPORTEMENTS_PAR_DEFAUT) =>
  p.remplace && (c.remplacent.has(p.type) || (p.etat === 'integree' && descendEnSeances(p.type, c) && !c.interrompent.has(p.type)));

export interface RegleACalculer {
  id: string;
  type: string;
  matiereId: string | null;
  cohorteId: string | null;
  salle: string | null;
  debutLe: string;
  heureDebut: string;
  heureFin: string;
  rrule: string;
  exdates: string | null;
  periodesSpeciales: boolean;
  /** Qui intervient à la place du professeur de la matière — une préparation (0.03.6) ; vide d'ordinaire. */
  intervenantId?: string | null;
}

/** Une période de la classe, en jours muraux ; ses heures quand elle remplace. */
export interface PeriodeDeLaClasse {
  debutLe: string;
  finLe: string;
  heureDebut: string;
  heureFin: string;
}

export interface SeanceEnBase {
  id: string;
  /** La règle qui l'a posée ; vide pour une séance détachée orpheline. */
  regleId: string | null;
  debut: string;
  fin: string;
  salle: string | null;
  matiereId: string | null;
  type: string;
  cohorteId: string | null;
  /** Le remplaçant posé sur la séance : l'intervenant de sa règle (0.03.6). */
  remplacantId?: string | null;
  /** Appel fait, ou réaménagée, ou portant le cahier : elle reste. */
  aServi: boolean;
}

export interface SeanceAPoser {
  regleId: string;
  remplacantId: string | null;
  type: string;
  matiereId: string | null;
  cohorteId: string | null;
  salle: string | null;
  debut: string;
  fin: string;
}

export interface Ecart {
  aPoser: SeanceAPoser[];
  aRetirer: string[];
  aCorriger: Array<{ id: string; debut: string; fin: string; salle: string | null; matiereId: string | null; type: string; cohorteId: string | null; remplacantId: string | null }>;
  /** Les séances qui ont servi, laissées où elles sont. */
  gardees: number;
  /** Parmi elles, celles que le calcul aurait retirées : le geste les garde parce qu'elles ont servi. */
  preservees: number;
}

export interface EntreeDuCalcul {
  regles: RegleACalculer[];
  speciales: PeriodeDeLaClasse[];
  remplacantes: PeriodeDeLaClasse[];
  /** Les séances des règles en base, et les orphelines détachées de la classe. */
  enBase: SeanceEnBase[];
}

const jour = (mural: string) => mural.slice(0, 10);
const heure = (mural: string) => mural.slice(11, 16);
const seCroisent = (a: { debut: string; fin: string }, b: { debut: string; fin: string }) => a.debut < b.fin && b.debut < a.fin;

/** Les jours d'une période, bornes comprises. */
function joursDe(p: PeriodeDeLaClasse): string[] {
  const l: string[] = [];
  for (let j = p.debutLe; j <= p.finLe; j = jourDecale(j, 1)) l.push(j);
  return l;
}

/** Les occurrences voulues d'une règle, une fois l'Agenda appliqué. */
export function occurrencesVoulues(r: RegleACalculer, speciales: PeriodeDeLaClasse[], remplacantes: PeriodeDeLaClasse[]): Array<{ debut: string; fin: string }> {
  const joursSpeciaux = new Set(r.periodesSpeciales ? [] : speciales.flatMap(joursDe));
  return engendrerLesOccurrences(r).filter((o) => {
    const j = jour(o.debut);
    if (joursSpeciaux.has(j)) return false;
    // Une période qui remplace prend le créneau, sur ses jours et ses heures.
    return !remplacantes.some(
      (p) => j >= p.debutLe && j <= p.finLe && seCroisent({ debut: heure(o.debut), fin: heure(o.fin) }, { debut: p.heureDebut, fin: p.heureFin })
    );
  });
}

/**
 * **La portée d'un geste** : un geste ne calcule que ce qu'il désigne — une
 * règle, une règle entre deux dates, ou toutes les règles de la classe entre
 * les dates d'une période (Sadik, 24 oct. : un aperçu qui parlait de
 * vacances pour un geste d'un seul lundi déroutait).
 */
export interface Portee {
  regleIds?: string[];
  du?: string;
  au?: string;
}

export const dansLaPortee = (p: Portee | undefined, j: string) => (!p?.du || j >= p.du) && (!p?.au || j <= p.au);

export function calculerLaClasse(e: EntreeDuCalcul, portee?: Portee): Ecart {
  const ecart: Ecart = { aPoser: [], aRetirer: [], aCorriger: [], gardees: 0, preservees: 0 };
  for (const r of e.regles) {
    if (portee?.regleIds && !portee.regleIds.includes(r.id)) continue;
    const siennes = e.enBase.filter((s) => s.regleId === r.id && dansLaPortee(portee, jour(s.debut)));
    const servies = siennes.filter((s) => s.aServi);
    const libres = siennes.filter((s) => !s.aServi);
    ecart.gardees += servies.length;
    // Un jour où une séance a servi — la sienne, ou une orpheline de la même
    // matière sur le créneau — ne se repeuple pas.
    const orphelines = e.enBase.filter((s) => !s.regleId && s.aServi && s.matiereId === r.matiereId && s.type === r.type);
    const pris = new Set(servies.map((s) => jour(s.debut)));
    for (const o of orphelines) if (seCroisent({ debut: heure(o.debut), fin: heure(o.fin) }, { debut: r.heureDebut, fin: r.heureFin })) pris.add(jour(o.debut));

    const toutesVoulues = occurrencesVoulues(r, e.speciales, e.remplacantes).filter((o) => dansLaPortee(portee, jour(o.debut)));
    const joursVoulus = new Set(toutesVoulues.map((o) => jour(o.debut)));
    // Une séance qui a servi, un jour où la règle ne veut plus rien : elle reste, et se dit.
    ecart.preservees += servies.filter((s) => !joursVoulus.has(jour(s.debut))).length;
    const voulues = toutesVoulues.filter((o) => !pris.has(jour(o.debut)));
    const parJour = new Map<string, SeanceEnBase[]>();
    for (const s of libres) parJour.set(jour(s.debut), [...(parJour.get(jour(s.debut)) ?? []), s]);

    for (const o of voulues) {
      const la = parJour.get(jour(o.debut))?.shift();
      const remplacantId = r.intervenantId ?? null;
      const champs = { debut: o.debut, fin: o.fin, salle: r.salle, matiereId: r.matiereId, type: r.type, cohorteId: r.cohorteId, remplacantId };
      if (!la) {
        ecart.aPoser.push({ regleId: r.id, ...champs });
        continue;
      }
      if (la.debut !== o.debut || la.fin !== o.fin || la.salle !== r.salle || la.matiereId !== r.matiereId || la.type !== r.type || la.cohorteId !== r.cohorteId || (la.remplacantId ?? null) !== remplacantId) {
        ecart.aCorriger.push({ id: la.id, ...champs });
      }
    }
    for (const restes of parJour.values()) ecart.aRetirer.push(...restes.map((s) => s.id));
  }
  return ecart;
}

/**
 * **Les chevauchements que l'emploi du temps garderait** : deux séances de la
 * classe sur des heures qui se croisent, pour le même public (la classe
 * entière, ou le même groupe). Par couple de règles, avec un premier jour.
 */
export function chevauchements(
  seances: Array<{ regleId: string | null; debut: string; fin: string; cohorteId: string | null }>
): Array<{ a: string; b: string; nombre: number; premier: string }> {
  const parJour = new Map<string, typeof seances>();
  for (const s of seances) parJour.set(jour(s.debut), [...(parJour.get(jour(s.debut)) ?? []), s]);
  const couples = new Map<string, { a: string; b: string; nombre: number; premier: string }>();
  for (const [j, l] of parJour) {
    for (let i = 0; i < l.length; i++)
      for (let k = i + 1; k < l.length; k++) {
        const [x, y] = [l[i], l[k]];
        if (!x.regleId || !y.regleId || x.regleId === y.regleId || !seCroisent(x, y)) continue;
        if (x.cohorteId && y.cohorteId && x.cohorteId !== y.cohorteId) continue;
        const [a, b] = [x.regleId, y.regleId].sort();
        const c = couples.get(`${a}|${b}`) ?? { a, b, nombre: 0, premier: j };
        c.nombre++;
        if (j < c.premier) c.premier = j;
        couples.set(`${a}|${b}`, c);
      }
  }
  return [...couples.values()];
}
