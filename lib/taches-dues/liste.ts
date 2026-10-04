/**
 * **La liste des tâches dues, à cet instant** (0.29, lot 2) — ce que *Mes
 * tâches* montre d'une personne, à partir des lectures partagées avec les
 * rappels.
 *
 * Une tâche **paraît** à un moment (le début de la séance pour l'appel, la
 * veille à 19 h pour les planches…), passe **en retard** à son échéance, et
 * **quitte la liste** quand ce qu'elle demande est fait — ou sept jours après
 * l'échéance : au-delà, l'oubli relève des relevés de la direction (Sadik,
 * 4 oct.).
 *
 * **Pur** : `maintenant` et `fuseau` se passent en argument. Toutes les heures
 * sont murales, `AAAA-MM-JJ HH:MM`.
 */
import { heureMuraleDuCentre, jourDuCentre } from '@/lib/sis/horloge';
import { jourDecale, rangDuJour } from '@/lib/sis/recurrence';
import { lundiDe } from '@/lib/sis/colles-dates';
import { semaineSuivante } from '@/lib/lms/programme-de-colle';
import type { SeanceSansAppel } from '@/lib/taches-dues/appel';
import type { SeanceDuCahier } from '@/lib/taches-dues/cahier';
import type { ColleAPlancher } from '@/lib/taches-dues/planches';
import type { RapportsDuColleur } from '@/lib/taches-dues/rapports';
import type { CoursDuProgramme } from '@/lib/taches-dues/programme';

export type GenreDeTache = 'appel' | 'cahier' | 'planches' | 'rapports' | 'programme';

export interface TacheDue {
  genre: GenreDeTache;
  /** Unique dans la liste. */
  cle: string;
  /** Le jour où elle tombe. */
  jour: string;
  /** L'heure de la séance, s'il y en a une, `HH:MM`. */
  heure: string | null;
  classe: string | null;
  matiere: string | null;
  /** Un compte : planches manquantes, rapports à compléter. */
  nombre: number | null;
  /** Le chemin du site qui la traite ; le retour à la liste y est joint. */
  lien: string;
  enRetard: boolean;
}

export const RETOUR = '/sis/taches';
/** L'heure de la veille où les planches deviennent dues (Sadik, 4 oct.). */
export const HEURE_DES_PLANCHES = '19:00';
/** Combien de jours une tâche reste après son échéance. */
export const JOURS_DE_RETARD = 7;

const VENDREDI = 4;
const SAMEDI = 5;
const DIMANCHE = 6;

export interface Reglages {
  /** Le délai du rappel d'appel, en minutes : l'appel est en retard au-delà. */
  delaiAppelMinutes: number;
  /** L'heure du rappel du cahier : l'entrée est en retard au-delà, le jour même. */
  heureCahier: string;
  /** L'heure du rappel du programme, le vendredi : la tâche paraît alors. */
  heureProgramme: string;
  /** L'échéance des rapports, le samedi. */
  heureRapports: string;
}

export interface Lectures {
  appels: SeanceSansAppel[];
  cahier: SeanceDuCahier[];
  planches: ColleAPlancher[];
  /** Une ligne par semaine lue (la courante, la précédente). */
  rapports: Array<RapportsDuColleur & { semaine: string }>;
  programme: CoursDuProgramme[];
}

const minutes = (mural: string, m: number) => {
  const [j, h] = [mural.slice(0, 10), mural.slice(11, 16)];
  const total = Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5)) + m;
  const jours = Math.floor(total / 1440);
  const reste = ((total % 1440) + 1440) % 1440;
  return `${jourDecale(j, jours)} ${String(Math.floor(reste / 60)).padStart(2, '0')}:${String(reste % 60).padStart(2, '0')}`;
};

const avecRetour = (chemin: string) => `${chemin}${chemin.includes('?') ? '&' : '?'}retour=${encodeURIComponent(RETOUR)}`;

/** Les tâches dues d'une personne, à cet instant. */
export function tachesDues(lu: Lectures, { maintenant, fuseau, reglages }: { maintenant: Date; fuseau: string; reglages: Reglages }): TacheDue[] {
  const mur = heureMuraleDuCentre(maintenant, fuseau).replace('T', ' ');
  const aujourdhui = jourDuCentre(maintenant, fuseau);
  const limite = minutes(mur, -JOURS_DE_RETARD * 1440);
  const taches: Array<TacheDue & { paraitLe: string; echeance: string }> = [];

  for (const s of lu.appels) {
    if (s.appelLe) continue;
    const debut = s.debut.slice(0, 16);
    taches.push({
      genre: 'appel',
      cle: `appel:${s.id}`,
      jour: debut.slice(0, 10),
      heure: debut.slice(11, 16),
      classe: s.classe,
      matiere: s.matiere,
      nombre: null,
      lien: avecRetour(`/sis/absences?seance=${encodeURIComponent(s.id)}`),
      paraitLe: debut,
      echeance: minutes(debut, reglages.delaiAppelMinutes),
      enRetard: false
    });
  }

  for (const s of lu.cahier) {
    if (s.aUneEntree || !s.matiereId) continue;
    const jour = s.debut.slice(0, 10);
    taches.push({
      genre: 'cahier',
      cle: `cahier:${s.id}`,
      jour,
      heure: s.debut.slice(11, 16),
      classe: s.classe,
      matiere: s.matiere,
      nombre: null,
      lien: avecRetour(`/lms/cours/${encodeURIComponent(s.classeId)}/${encodeURIComponent(s.matiereId)}?vue=cahier&seance=${encodeURIComponent(s.id)}`),
      paraitLe: s.fin.slice(0, 16),
      echeance: `${jour} ${reglages.heureCahier}`,
      enRetard: false
    });
  }

  for (const c of lu.planches) {
    const manquent = c.eleves - c.planches;
    if (manquent <= 0) continue;
    const debut = c.debut.slice(0, 16);
    const jour = debut.slice(0, 10);
    taches.push({
      genre: 'planches',
      cle: `planches:${c.seanceId}`,
      jour,
      heure: debut.slice(11, 16),
      classe: c.classe,
      matiere: c.matiere,
      nombre: manquent,
      lien: avecRetour(`/lms/colles?du=${c.semaine}&creneau=${encodeURIComponent(c.creneauId)}&fenetre=planche`),
      paraitLe: `${jourDecale(jour, -1)} ${HEURE_DES_PLANCHES}`,
      echeance: debut,
      enRetard: false
    });
  }

  for (const r of lu.rapports) {
    if (r.rapports <= 0) continue;
    const samedi = jourDecale(r.semaine, SAMEDI);
    taches.push({
      genre: 'rapports',
      cle: `rapports:${r.semaine}`,
      jour: samedi,
      heure: null,
      classe: null,
      matiere: null,
      nombre: r.rapports,
      lien: avecRetour(`/lms/colles?du=${r.semaine}`),
      paraitLe: `${r.semaine} 00:00`,
      echeance: `${samedi} ${reglages.heureRapports}`,
      enRetard: false
    });
  }

  // Le programme de la semaine suivante : du vendredi à l'heure du rappel au
  // dimanche soir ; il s'efface de lui-même au lundi (Sadik, 4 oct.).
  const rang = rangDuJour(aujourdhui);
  const finDeSemaine = (rang === VENDREDI && mur.slice(11, 16) >= reglages.heureProgramme) || rang === SAMEDI || rang === DIMANCHE;
  if (finDeSemaine) {
    const semaine = semaineSuivante(aujourdhui);
    const vendredi = jourDecale(lundiDe(aujourdhui), VENDREDI);
    for (const c of lu.programme) {
      if (!c.aDesColles || c.aUnProgramme) continue;
      taches.push({
        genre: 'programme',
        cle: `programme:${c.classeId}:${c.matiereId}:${semaine}`,
        jour: vendredi,
        heure: null,
        classe: c.classe,
        matiere: c.matiere,
        nombre: null,
        lien: `/lms/colles/programme?classe=${encodeURIComponent(c.classeId)}&matiere=${encodeURIComponent(c.matiereId)}&semaine=${semaine}`,
        paraitLe: `${vendredi} ${reglages.heureProgramme}`,
        echeance: `${semaine} 00:00`,
        enRetard: false
      });
    }
  }

  return taches
    .filter((t) => t.paraitLe <= mur && t.echeance >= limite)
    .map(({ paraitLe: _p, echeance, ...t }) => ({ ...t, enRetard: echeance <= mur }))
    .sort((a, b) => `${a.jour} ${a.heure ?? '99:99'}`.localeCompare(`${b.jour} ${b.heure ?? '99:99'}`) || a.genre.localeCompare(b.genre));
}

export type Vue = 'jour' | 'semaine';

/**
 * **Ce qu'une vue montre.** Les tâches de ses jours ; et, si elle contient
 * aujourd'hui, toutes celles qui attendent — le retard d'hier et les planches
 * de demain se lisent dans la vue du jour.
 */
export function bornesDeLaVue(vue: Vue, du: string): { debut: string; fin: string } {
  const debut = vue === 'semaine' ? lundiDe(du) : du;
  return { debut, fin: jourDecale(debut, vue === 'semaine' ? 7 : 1) };
}

export function dansLaVue(t: { jour: string }, vue: Vue, du: string, aujourdhui: string): boolean {
  const { debut, fin } = bornesDeLaVue(vue, du);
  if (aujourdhui >= debut && aujourdhui < fin) return true;
  return t.jour >= debut && t.jour < fin;
}
