/**
 * **Les séances qui attendent leur entrée au cahier** — ce que le rappel du
 * soir réclame et ce que *Mes tâches* montre (0.29, lot 1).
 *
 * Le destinataire est le professeur du cours : un remplacement n'y change
 * rien (Sadik, 1ᵉʳ oct.).
 */
import type { Sql } from 'postgres';

export interface SeanceDuCahier {
  id: string;
  /** Heures murales, `AAAA-MM-JJ HH:MM:SS`. */
  debut: string;
  fin: string;
  classeId: string;
  matiereId: string | null;
  classe: string;
  matiere: string | null;
  aUneEntree: boolean;
  rappelLe: Date | null;
  destinataireId: string | null;
  destinataireEmail: string | null;
}

export interface LectureDuCahier {
  /** Heures murales : `debut >= depuis` et `debut < jusqua`. */
  depuis: string;
  jusqua: string;
  responsable?: string;
  avecDemonstration?: boolean;
}

export async function seancesDuCahier(sql: Sql, l: LectureDuCahier): Promise<SeanceDuCahier[]> {
  const lignes = await sql<SeanceDuCahier[]>`
    SELECT s.id,
           to_char(s.debut, 'YYYY-MM-DD HH24:MI:SS') AS debut,
           to_char(s.fin, 'YYYY-MM-DD HH24:MI:SS')   AS fin,
           s.classe_id                               AS "classeId",
           s.matiere_id                              AS "matiereId",
           c.nom                                     AS classe,
           m.nom                                     AS matiere,
           (e.seance_id IS NOT NULL)                 AS "aUneEntree",
           r.envoye_le                               AS "rappelLe",
           a.personne_id                             AS "destinataireId",
           p.email                                   AS "destinataireEmail"
      FROM seances s
      JOIN classes c ON c.id = s.classe_id
      LEFT JOIN matieres m ON m.id = s.matiere_id
      LEFT JOIN affectations a
             ON a.classe_id = s.classe_id AND a.matiere_id = s.matiere_id AND a.annee = s.annee
      LEFT JOIN personnes p ON p.id = a.personne_id
      LEFT JOIN cahier_entrees e ON e.seance_id = s.id
      LEFT JOIN cahier_rappels r ON r.seance_id = s.id
     WHERE s.type IN ('cours', 'tp')
       AND s.debut >= ${l.depuis}::text::timestamp
       AND s.debut < ${l.jusqua}::text::timestamp
       ${l.avecDemonstration ? sql`` : sql`AND NOT c.demonstration`}
       ${l.responsable ? sql`AND a.personne_id = ${l.responsable}` : sql``}
     ORDER BY s.debut
  `;
  return [...lignes];
}
