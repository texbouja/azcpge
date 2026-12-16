/**
 * **Les colles dont des planches manquent** (0.29, lot 2) — par séance du
 * colleur : combien d'élèves de son groupe, combien de planches posées.
 * *Mes tâches* la montre la veille à 19 h (Sadik, 4 oct. : le sujet
 * s'imprime avant la colle).
 *
 * Les élèves d'une colle sont les membres de la cohorte de sa séance ; une
 * planche se rattache au créneau, à la semaine (son lundi) et à l'élève.
 */
import type { Sql } from 'postgres';

export interface ColleAPlancher {
  seanceId: string;
  creneauId: string;
  /** Heure murale, `AAAA-MM-JJ HH:MM:SS`. */
  debut: string;
  /** Le lundi de la semaine de la colle. */
  semaine: string;
  classe: string;
  matiere: string | null;
  nature: string;
  colleurId: string;
  eleves: number;
  planches: number;
}

export interface LectureDesPlanches {
  depuis: string;
  jusqua: string;
  responsable?: string;
}

export async function collesAPlancher(sql: Sql, l: LectureDesPlanches): Promise<ColleAPlancher[]> {
  const lignes = await sql<ColleAPlancher[]>`
    SELECT s.id                                          AS "seanceId",
           s.creneau_colle_id                            AS "creneauId",
           to_char(s.debut, 'YYYY-MM-DD HH24:MI:SS')     AS debut,
           to_char(date_trunc('week', s.debut), 'YYYY-MM-DD') AS semaine,
           c.nom                                         AS classe,
           m.nom                                         AS matiere,
           s.type                                        AS nature,
           s.colleur_id                                  AS "colleurId",
           count(DISTINCT se.personne_id)::int           AS eleves,
           count(DISTINCT pl.eleve_id)::int              AS planches
      FROM seances s
      JOIN classes c ON c.id = s.classe_id
      LEFT JOIN matieres m ON m.id = s.matiere_id
      -- Les élèves de la séance (0.22.23).
      LEFT JOIN seances_eleves se ON se.seance_id = s.id
            -- Un élève dispensé de la matière n'attend pas de planche (0.04.12).
            AND NOT EXISTS (SELECT 1 FROM dispenses d WHERE d.annee = s.annee AND d.personne_id = se.personne_id AND d.matiere_id = s.matiere_id)
      LEFT JOIN colles_planches pl
             ON pl.creneau_id = s.creneau_colle_id
            AND pl.semaine = date_trunc('week', s.debut)::date
            AND pl.eleve_id = se.personne_id
     WHERE s.type IN ('colle', 'simulation')
       AND s.creneau_colle_id IS NOT NULL
       AND s.colleur_id IS NOT NULL
       AND s.debut >= ${l.depuis}::text::timestamp
       AND s.debut < ${l.jusqua}::text::timestamp
       ${l.responsable ? sql`AND s.colleur_id = ${l.responsable}` : sql``}
     GROUP BY s.id, c.nom, m.nom
     ORDER BY s.debut
  `;
  return [...lignes];
}
