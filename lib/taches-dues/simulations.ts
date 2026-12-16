/**
 * **Les simulations de *Mes tâches*** (chantier 0.33) — ce que la liste
 * montre d'une simulation de l'oral :
 *
 * - **la séance**, au professeur qui la tient et à l'élève qui la passe ;
 * - **le programme de la semaine suivante**, au superstaff, par niveau : ses
 *   créneaux, et combien ont leur élève.
 *
 * Les bornes sont des heures murales du centre.
 */
import type { Sql } from 'postgres';

export interface SimulationDeLaPersonne {
  id: string;
  /** Heures murales, `AAAA-MM-JJ HH:MM:SS`. */
  debut: string;
  fin: string;
  matiere: string | null;
  /** `colleur` : la personne la tient ; `eleve` : elle la passe. */
  role: 'colleur' | 'eleve';
  /** L'autre : l'élève pour le professeur, le professeur pour l'élève. */
  autre: string | null;
}

export async function simulationsDeLaPersonne(sql: Sql, l: { depuis: string; jusqua: string; personne: string }): Promise<SimulationDeLaPersonne[]> {
  const lignes = await sql<SimulationDeLaPersonne[]>`
    SELECT s.id,
           to_char(s.debut, 'YYYY-MM-DD HH24:MI:SS') AS debut,
           to_char(s.fin, 'YYYY-MM-DD HH24:MI:SS')   AS fin,
           m.nom_court                               AS matiere,
           CASE WHEN s.colleur_id = ${l.personne} THEN 'colleur' ELSE 'eleve' END AS role,
           -- Les élèves de la séance (0.22.23) : un, deux ou trois.
           CASE WHEN s.colleur_id = ${l.personne}
                THEN (SELECT string_agg(e.prenom || ' ' || e.nom, ', ' ORDER BY e.nom, e.prenom)
                        FROM seances_eleves x JOIN personnes e ON e.id = x.personne_id
                       WHERE x.seance_id = s.id)
                ELSE p.prenom || ' ' || p.nom END AS autre
      FROM seances s
      LEFT JOIN matieres m ON m.id = s.matiere_id
      LEFT JOIN personnes p ON p.id = s.colleur_id
     WHERE s.type = 'simulation'
       AND s.debut >= ${l.depuis}::text::timestamp
       AND s.debut < ${l.jusqua}::text::timestamp
       AND (s.colleur_id = ${l.personne}
            OR EXISTS (SELECT 1 FROM seances_eleves x WHERE x.seance_id = s.id AND x.personne_id = ${l.personne}))
     ORDER BY s.debut
  `;
  return [...lignes];
}

export interface ProgrammeDeSimulation {
  niveau: string;
  /** Les créneaux datés du calendrier du niveau. */
  creneaux: number;
  /** Ceux qui ont leur élève, la semaine visée. */
  affectes: number;
}

/** Les programmes des simulations d'une semaine (son lundi), niveau par niveau. */
export async function programmesDesSimulations(sql: Sql, l: { annee: string; semaine: string }): Promise<ProgrammeDeSimulation[]> {
  const lignes = await sql<ProgrammeDeSimulation[]>`
    SELECT k.niveau,
           count(DISTINCT c.id)::int        AS creneaux,
           count(DISTINCT ss.creneau_id)::int AS affectes
      FROM colloscopes k
      JOIN colles_lignes li ON li.colloscope_id = k.id
      JOIN colles_creneaux c ON c.ligne_id = li.id AND c.jour IS NOT NULL AND c.debut IS NOT NULL
      LEFT JOIN simulations_semaines ss ON ss.creneau_id = c.id AND ss.semaine = ${l.semaine}::text::date
     WHERE k.nature = 'simulation' AND k.niveau IS NOT NULL AND k.annee = ${l.annee}
       -- Un niveau réel seulement : celui de la démonstration (« DÉMO ») n'a aucune classe réelle.
       AND k.niveau IN (SELECT niveau FROM classes WHERE annee = k.annee)
     GROUP BY k.niveau
     ORDER BY k.niveau
  `;
  return [...lignes];
}
