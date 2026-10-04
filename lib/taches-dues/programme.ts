/**
 * **Les cours qui attendent le programme de colle de la semaine suivante** —
 * ce que le rappel du vendredi réclame et ce que *Mes tâches* montre en fin
 * de semaine (0.29, lot 1).
 *
 * Un cours d'un professeur dont la classe a des colles de la matière la
 * semaine visée : des séances posées par l'intégration du colloscope.
 */
import type { Sql } from 'postgres';
import { jourDecale } from '@/lib/sis/recurrence';

export interface CoursDuProgramme {
  classeId: string;
  matiereId: string;
  classe: string;
  matiere: string;
  personneId: string;
  email: string | null;
  aDesColles: boolean;
  aUnProgramme: boolean;
  rappelLe: Date | null;
}

export interface LectureDuProgramme {
  /** Le lundi de la semaine visée, jour mural. */
  semaine: string;
  annee: string;
  responsable?: string;
  avecDemonstration?: boolean;
}

export async function coursDuProgramme(sql: Sql, l: LectureDuProgramme): Promise<CoursDuProgramme[]> {
  const lignes = await sql<CoursDuProgramme[]>`
    SELECT DISTINCT a.classe_id AS "classeId", a.matiere_id AS "matiereId", c.nom AS classe, m.nom AS matiere,
           p.id AS "personneId", p.email,
           EXISTS (SELECT 1 FROM seances s
                    WHERE s.classe_id = a.classe_id AND s.matiere_id = a.matiere_id AND s.creneau_colle_id IS NOT NULL
                      AND s.debut >= ${`${l.semaine} 00:00:00`}::text::timestamp
                      AND s.debut <  ${`${jourDecale(l.semaine, 7)} 00:00:00`}::text::timestamp) AS "aDesColles",
           (ps.classe_id IS NOT NULL) AS "aUnProgramme",
           r.envoye_le AS "rappelLe"
      FROM affectations a
      JOIN classes c ON c.id = a.classe_id
      JOIN matieres m ON m.id = a.matiere_id
      JOIN personnes p ON p.id = a.personne_id
      LEFT JOIN colles_programmes_semaine ps ON ps.classe_id = a.classe_id AND ps.matiere_id = a.matiere_id AND ps.semaine = ${l.semaine}::text::date
      LEFT JOIN colles_programmes_rappels r ON r.classe_id = a.classe_id AND r.matiere_id = a.matiere_id AND r.semaine = ${l.semaine}::text::date
     WHERE a.annee = ${l.annee} AND a.matiere_id IS NOT NULL
       ${l.avecDemonstration ? sql`` : sql`AND NOT p.demonstration AND NOT c.demonstration`}
       ${l.responsable ? sql`AND a.personne_id = ${l.responsable}` : sql``}
  `;
  return [...lignes];
}
