/**
 * **La liste des tâches dues** (0.29, lot 2 ; statuts, 0.29.1) — ce que
 * *Mes tâches* montre d'une personne — seule à les tenir depuis que les
 * rappels par courrier se sont tus (0.29.2).
 *
 * Chaque tâche porte un **statut** (Sadik, 7 oct.) : **à venir** avant son
 * moment (le début de la séance pour l'appel, la veille à 19 h pour les
 * planches…), **ouverte** ensuite, **en retard** à son échéance,
 * **terminée** quand ce qu'elle demande est fait. Une tâche en retard quitte
 * la liste sept jours après l'échéance : au-delà, l'oubli relève des relevés
 * de la direction (Sadik, 4 oct.).
 *
 * **Pur** : `maintenant` et `fuseau` se passent en argument. Toutes les heures
 * sont murales, `AAAA-MM-JJ HH:MM`.
 */
import { heureMuraleDuCentre, jourDuCentre } from '@/lib/sis/horloge';
import { idDeLaMatiere } from '@/lib/lms/sujets';
import { jourDecale } from '@/lib/sis/recurrence';
import { lundiDe } from '@/lib/sis/colles-dates';
import { semaineSuivante } from '@/lib/lms/programme-de-colle';
import type { SeanceDeLAppel } from '@/lib/taches-dues/appel';
import type { SeanceDuCahier } from '@/lib/taches-dues/cahier';
import type { ColleAPlancher } from '@/lib/taches-dues/planches';
import type { RapportsDuColleur } from '@/lib/taches-dues/rapports';
import type { CoursDuProgramme } from '@/lib/taches-dues/programme';
import type { ProgrammeDeSimulation, SimulationDeLaPersonne } from '@/lib/taches-dues/simulations';
import type { EpreuveDActivite } from '@/lib/taches-dues/activites';

export type GenreDeTache = 'appel' | 'cahier' | 'planches' | 'rapports' | 'programme' | 'simulation' | 'simulations' | 'reclamation' | 'sujet' | 'colle' | 'activite' | 'recommandation';
export type Statut = 'a_venir' | 'ouverte' | 'en_retard' | 'terminee';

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
  statut: Statut;
  /** Une colle de l'élève (0.29.3) : sa salle, son colleur. */
  salle?: string | null;
  colleur?: string | null;
}

export const RETOUR = '/sis/taches';
/** L'heure de la veille où les planches deviennent dues (Sadik, 4 oct.). */
export const HEURE_DES_PLANCHES = '19:00';
/** Combien de jours une tâche reste après son échéance. */
export const JOURS_DE_RETARD = 7;

const VENDREDI = 4;
const SAMEDI = 5;

export interface Reglages {
  /** Minutes après le début : l'appel est en retard au-delà. */
  delaiAppelMinutes: number;
  /** L'entrée au cahier est en retard au-delà, le jour même. */
  heureCahier: string;
  /** Le vendredi : la tâche du programme s'ouvre alors. */
  heureProgramme: string;
  /** L'échéance des rapports, le samedi. */
  heureRapports: string;
}

export interface Lectures {
  appels: SeanceDeLAppel[];
  cahier: SeanceDuCahier[];
  planches: ColleAPlancher[];
  /** Une ligne par semaine lue (la courante, la précédente). */
  rapports: Array<RapportsDuColleur & { semaine: string }>;
  programme: CoursDuProgramme[];
  /** La simulation de l'oral que la personne tient ou passe (0.33). */
  simulations?: SimulationDeLaPersonne[];
  /** Les programmes des simulations de la semaine suivante, au superstaff (0.33). */
  programmesDeSimulation?: ProgrammeDeSimulation[];
  /** Les épreuves d'activité qu'il tient : leurs documents à publier (15 nov. 2026). */
  activites?: EpreuveDActivite[];
}

const minutes = (mural: string, m: number) => {
  const [j, h] = [mural.slice(0, 10), mural.slice(11, 16)];
  const total = Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5)) + m;
  const jours = Math.floor(total / 1440);
  const reste = ((total % 1440) + 1440) % 1440;
  return `${jourDecale(j, jours)} ${String(Math.floor(reste / 60)).padStart(2, '0')}:${String(reste % 60).padStart(2, '0')}`;
};

export const avecRetour = (chemin: string) => `${chemin}${chemin.includes('?') ? '&' : '?'}retour=${encodeURIComponent(RETOUR)}`;

/**
 * **Les réclamations ouvertes, à qui les traite** (0.23.2) : une tâche par
 * réclamation, chaque jour, **jusqu'à sa clôture** — sans la limite des sept
 * jours : une réclamation ne doit pas passer inaperçue. Pur.
 */
export function tachesDesReclamations(
  ouvertes: Array<{ id: string; eleve: string; classe: string | null; libelle: string; creeLe: Date }>,
  fuseau: string
): TacheDue[] {
  return ouvertes.map((r) => ({
    genre: 'reclamation',
    cle: `reclamation-${r.id}`,
    jour: jourDuCentre(r.creeLe, fuseau),
    heure: null,
    classe: r.classe,
    matiere: `${r.eleve} · ${r.libelle}`,
    nombre: null,
    lien: avecRetour(`/sis/reclamations?ouvrir=${encodeURIComponent(r.id)}`),
    statut: 'ouverte'
  }));
}

/**
 * **Les sujets proposés, à qui les valide** (0.64.1) : une tâche par
 * proposition en attente, jusqu'à la décision. Elle ouvre les propositions
 * de la matière. Pur.
 */
export function tachesDesSujetsProposes(
  enAttente: Array<{ id: string; auteur: string; matiere: string; intitule: string; proposeLe: Date }>,
  fuseau: string
): TacheDue[] {
  return enAttente.map((p) => ({
    genre: 'sujet',
    cle: `sujet-${p.id}`,
    jour: jourDuCentre(p.proposeLe, fuseau),
    heure: null,
    classe: null,
    matiere: `${p.intitule} · ${p.auteur}`,
    nombre: null,
    lien: avecRetour(`/mur/sujets/${encodeURIComponent(idDeLaMatiere(p.matiere))}?propositions=1`),
    statut: 'ouverte'
  }));
}

/**
 * **Les lettres de recommandation, à qui les écrit** (0.97, lot 6) : une
 * tâche par demande à laquelle répondre ou lettre à écrire, jusqu'à la
 * remise. Elle tombe à la date limite, et passe en retard au-delà ; sans
 * date limite, au jour de la demande. Pur.
 */
export function tachesDesRecommandations(
  enCours: Array<{ id: string; eleve: string; classe: string | null; organisme: string; dateLimite: string | null; demandeeLe: Date }>,
  { fuseau, aujourdhui }: { fuseau: string; aujourdhui: string }
): TacheDue[] {
  return enCours.map((d) => ({
    genre: 'recommandation',
    cle: `recommandation-${d.id}`,
    jour: d.dateLimite ?? jourDuCentre(d.demandeeLe, fuseau),
    heure: null,
    classe: d.classe,
    matiere: `${d.eleve} · ${d.organisme}`,
    nombre: null,
    lien: avecRetour('/sis/recommandations'),
    statut: d.dateLimite && d.dateLimite < aujourdhui ? 'en_retard' : 'ouverte'
  }));
}

/** Les tâches dues d'une personne, à cet instant. */
export function tachesDues(lu: Lectures, { maintenant, fuseau, reglages }: { maintenant: Date; fuseau: string; reglages: Reglages }): TacheDue[] {
  const mur = heureMuraleDuCentre(maintenant, fuseau).replace('T', ' ');
  const aujourdhui = jourDuCentre(maintenant, fuseau);
  const limite = minutes(mur, -JOURS_DE_RETARD * 1440);
  const taches: Array<Omit<TacheDue, 'statut'> & { paraitLe: string; echeance: string; fait: boolean }> = [];

  // Une épreuve d'activité (15 nov. 2026) : un appel pour toutes ses classes, fait quand chacune l'est.
  const epreuves = new Map<string, SeanceDeLAppel[]>();
  for (const s of lu.appels) if (s.periodeId) epreuves.set(`${s.periodeId}|${s.debut}`, [...(epreuves.get(`${s.periodeId}|${s.debut}`) ?? []), s]);
  for (const [cle, soeurs] of epreuves) {
    const s = soeurs[0];
    const debut = s.debut.slice(0, 16);
    taches.push({
      genre: 'appel',
      cle: `appel:epreuve:${cle}`,
      jour: debut.slice(0, 10),
      heure: debut.slice(11, 16),
      classe: s.activite ?? soeurs.map((x) => x.classe).join(', '),
      matiere: s.matiere,
      nombre: null,
      lien: avecRetour(`/sis/absences?seance=${encodeURIComponent(s.id)}`),
      paraitLe: debut,
      echeance: minutes(debut, reglages.delaiAppelMinutes),
      fait: soeurs.every((x) => x.appelLe !== null)
    });
  }

  for (const s of lu.appels) {
    if (s.periodeId) continue;
    const debut = s.debut.slice(0, 16);
    taches.push({
      genre: 'appel',
      cle: s.feuille ? `appel:${s.id}:${s.feuille}` : `appel:${s.id}`,
      jour: debut.slice(0, 10),
      heure: debut.slice(11, 16),
      classe: s.classe,
      matiere: s.matiere,
      nombre: null,
      lien: avecRetour(`/sis/absences?seance=${encodeURIComponent(s.id)}`),
      paraitLe: debut,
      echeance: minutes(debut, reglages.delaiAppelMinutes),
      fait: s.appelLe !== null
    });
  }

  for (const s of lu.cahier) {
    if (!s.matiereId) continue;
    const jour = s.debut.slice(0, 10);
    taches.push({
      genre: 'cahier',
      cle: `cahier:${s.id}`,
      jour,
      heure: s.debut.slice(11, 16),
      classe: s.classe,
      matiere: s.matiere,
      nombre: null,
      lien: avecRetour(`/lms/cahier?classe=${encodeURIComponent(s.classeId)}&matiere=${encodeURIComponent(s.matiereId)}&seance=${encodeURIComponent(s.id)}`),
      paraitLe: s.fin.slice(0, 16),
      echeance: `${jour} ${reglages.heureCahier}`,
      fait: s.aUneEntree
    });
  }

  // Un rattrapage de plusieurs classes : ses séances sœurs n'ont qu'un créneau, une tâche (0.22.16, lot 4).
  const plancheesVues = new Set<string>();
  for (const c of lu.planches) {
    if (c.eleves <= 0) continue;
    if (plancheesVues.has(`${c.creneauId}|${c.debut}`)) continue;
    plancheesVues.add(`${c.creneauId}|${c.debut}`);
    const manquent = c.eleves - c.planches;
    const debut = c.debut.slice(0, 16);
    const jour = debut.slice(0, 10);
    taches.push({
      genre: 'planches',
      cle: `planches:${c.seanceId}`,
      jour,
      heure: debut.slice(11, 16),
      classe: c.classe,
      matiere: c.matiere,
      nombre: manquent > 0 ? manquent : c.eleves,
      // Une simulation se prépare dans *Mes simulations* (0.33).
      lien: avecRetour(`/lms/${c.nature === 'simulation' ? 'simulations' : 'colles'}?du=${c.semaine}&creneau=${encodeURIComponent(c.creneauId)}&fenetre=planche`),
      paraitLe: `${jourDecale(jour, -1)} ${HEURE_DES_PLANCHES}`,
      echeance: debut,
      fait: manquent <= 0
    });
  }

  for (const r of lu.rapports) {
    if (r.total <= 0) continue;
    const samedi = jourDecale(r.semaine, SAMEDI);
    taches.push({
      genre: 'rapports',
      cle: `rapports:${r.semaine}`,
      jour: samedi,
      heure: null,
      classe: null,
      matiere: null,
      nombre: r.rapports > 0 ? r.rapports : r.total,
      lien: avecRetour(`/lms/colles?du=${r.semaine}`),
      paraitLe: `${r.semaine} 00:00`,
      echeance: `${samedi} ${reglages.heureRapports}`,
      fait: r.rapports <= 0
    });
  }

  // Le programme de la semaine suivante : ouvert du vendredi soir au
  // dimanche soir ; il s'efface de lui-même au lundi, sans retard
  // (Sadik, 4 oct.).
  const semaine = semaineSuivante(aujourdhui);
  const vendredi = jourDecale(lundiDe(aujourdhui), VENDREDI);
  for (const c of lu.programme) {
    if (!c.aDesColles) continue;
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
      fait: c.aUnProgramme
    });
  }

  // La simulation de l'oral (0.33) : à venir, ouverte pendant son heure, terminée ensuite.
  for (const s of lu.simulations ?? []) {
    const debut = s.debut.slice(0, 16);
    const fin = s.fin.slice(0, 16);
    taches.push({
      genre: 'simulation',
      cle: `simulation:${s.id}`,
      jour: debut.slice(0, 10),
      heure: debut.slice(11, 16),
      classe: s.autre,
      matiere: s.matiere,
      nombre: null,
      lien: avecRetour(`/lms/${s.role === 'colleur' ? 'simulations' : 'colles'}?du=${lundiDe(debut.slice(0, 10))}`),
      paraitLe: debut,
      echeance: fin,
      fait: fin <= mur
    });
  }

  // Les documents d'une épreuve d'activité (15 nov. 2026) : dès le lundi de sa semaine, dus à son début ;
  // faits quand il a publié dans l'activité, dans la matière — une publication par épreuve.
  for (const e of lu.activites ?? []) {
    const debut = e.debut.slice(0, 16);
    const jour = debut.slice(0, 10);
    taches.push({
      genre: 'activite',
      cle: `activite:${e.periodeId}`,
      jour,
      heure: debut.slice(11, 16),
      classe: e.activite,
      matiere: e.matiere,
      nombre: null,
      salle: e.salle,
      lien: avecRetour(`/lms/activite/${encodeURIComponent(e.cohorteId)}`),
      paraitLe: `${lundiDe(jour)} 00:00`,
      echeance: debut,
      fait: e.publications >= e.rang
    });
  }

  // Le programme des simulations de la semaine suivante (0.33) : dû le samedi 14 h.
  const lundiSuivant = semaineSuivante(aujourdhui);
  for (const p of lu.programmesDeSimulation ?? []) {
    if (p.creneaux <= 0) continue;
    const samedi = jourDecale(lundiSuivant, -2);
    const manquent = p.creneaux - p.affectes;
    taches.push({
      genre: 'simulations',
      cle: `simulations:${p.niveau}:${lundiSuivant}`,
      jour: samedi,
      heure: '14:00',
      classe: p.niveau,
      matiere: null,
      nombre: manquent > 0 ? manquent : p.creneaux,
      lien: avecRetour(`/sis/colloscope?nature=simulation&niveau=${encodeURIComponent(p.niveau)}&semaine=${lundiSuivant}`),
      paraitLe: `${lundiDe(aujourdhui)} 00:00`,
      echeance: `${samedi} 14:00`,
      fait: manquent <= 0
    });
  }

  return taches
    .map(({ paraitLe, echeance, fait, ...t }) => ({
      ...t,
      echeance,
      statut: (fait ? 'terminee' : mur < paraitLe ? 'a_venir' : echeance <= mur ? 'en_retard' : 'ouverte') as Statut
    }))
    // Le programme et les rapports ne sont jamais en retard : ils s'effacent à leur échéance
    // (les rapports complets en fin de semaine ne sont plus une obligation, Sadik, 11 nov. 2026).
    .filter((t) => t.statut !== 'en_retard' || (t.genre !== 'programme' && t.genre !== 'rapports' && t.echeance >= limite))
    .map(({ echeance: _e, ...t }) => t)
    .sort((a, b) => `${a.jour} ${a.heure ?? '99:99'}`.localeCompare(`${b.jour} ${b.heure ?? '99:99'}`) || a.genre.localeCompare(b.genre));
}

export type Vue = 'jour' | 'semaine';

/**
 * **Ce qu'une vue montre.** Les tâches de ses jours, quel que soit leur
 * statut ; et, si elle contient aujourd'hui, toutes celles qui attendent —
 * le retard d'hier et les planches de demain se lisent dans la vue du jour.
 */
export function bornesDeLaVue(vue: Vue, du: string): { debut: string; fin: string } {
  const debut = vue === 'semaine' ? lundiDe(du) : du;
  return { debut, fin: jourDecale(debut, vue === 'semaine' ? 7 : 1) };
}

export function dansLaVue(t: { jour: string; statut: Statut }, vue: Vue, du: string, aujourdhui: string): boolean {
  const { debut, fin } = bornesDeLaVue(vue, du);
  const attend = t.statut === 'ouverte' || t.statut === 'en_retard';
  if (attend && aujourdhui >= debut && aujourdhui < fin) return true;
  return t.jour >= debut && t.jour < fin;
}
