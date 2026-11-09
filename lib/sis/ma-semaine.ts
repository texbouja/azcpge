/**
 * **Ma semaine** (chantier 0.22, lot 3.1) — ce qu'un professeur assure une
 * semaine donnée : une projection de l'emploi du temps et de l'Agenda,
 * réduite à ce qui le concerne directement.
 *
 * Deux sources : les **séances** (ce qui est descendu dans l'emploi du
 * temps) et les **événements** de l'Agenda qui n'y sont pas descendus — un DS
 * planifié, un conseil, un rattrapage de colle. Un événement descendu ne se
 * compte qu'une fois : par ses séances.
 *
 * Pur, et tout en jours et heures muraux.
 */
import { jourDecale } from '@/lib/sis/recurrence';

export interface SeanceDuProf {
  type: string;
  /** `YYYY-MM-DD HH:MM:SS`, murale. */
  debut: string;
  fin: string;
  matiere: string | null;
  classe: string | null;
  groupe: string | null;
  salle: string | null;
  periodeId: string | null;
  libellePeriode: string | null;
  remplace: boolean;
}

export interface EvenementDuProf {
  id: string;
  type: string;
  libelle: string;
  debutLe: string;
  finLe: string;
  heureDebut: string;
  heureFin: string;
  matiere: string | null;
  classes: string[];
  groupes: string[];
  /** Les élèves nommés d'un rattrapage (0.22.16). */
  nommes?: string[];
  salle: string | null;
}

export interface Intervention {
  debut: string;
  fin: string;
  nature: string;
  matiere: string | null;
  libelle: string | null;
  classes: string[];
  groupe: string | null;
  salle: string | null;
  remplace: boolean;
}

export interface JourDeLaSemaine {
  jour: string;
  interventions: Intervention[];
}

export function composerLaSemaine(lundi: string, seances: SeanceDuProf[], evenements: EvenementDuProf[]): JourDeLaSemaine[] {
  const jours = Array.from({ length: 7 }, (_, i) => jourDecale(lundi, i));
  const descendus = new Set(seances.map((s) => s.periodeId).filter(Boolean));

  const parJour = new Map<string, Intervention[]>(jours.map((j) => [j, []]));

  for (const s of seances) {
    parJour.get(s.debut.slice(0, 10))?.push({
      debut: s.debut.slice(11, 16),
      fin: s.fin.slice(11, 16),
      nature: s.type,
      matiere: s.matiere,
      libelle: s.matiere ? null : s.libellePeriode,
      classes: s.classe ? [s.classe] : [],
      groupe: s.groupe,
      salle: s.salle,
      remplace: s.remplace
    });
  }

  for (const e of evenements) {
    if (descendus.has(e.id)) continue;
    for (const jour of jours) {
      if (jour < e.debutLe || jour > e.finLe) continue;
      parJour.get(jour)!.push({
        debut: e.heureDebut,
        fin: e.heureFin,
        nature: e.type,
        matiere: e.matiere,
        libelle: e.libelle,
        classes: e.classes,
        groupe: [...e.groupes, ...(e.nommes ?? [])].join(', ') || null,
        salle: e.salle,
        remplace: false
      });
    }
  }

  return jours.map((jour) => ({
    jour,
    interventions: parJour
      .get(jour)!
      .sort(
        (a, b) =>
          a.debut.localeCompare(b.debut) ||
          a.fin.localeCompare(b.fin) ||
          (a.groupe ?? '').localeCompare(b.groupe ?? '', 'fr', { numeric: true })
      )
  }));
}
