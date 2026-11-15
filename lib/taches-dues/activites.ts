/**
 * **Les documents des séances d'activité** (Sadik, 15 nov. 2026) — *Mes
 * tâches* rappelle au professeur chaque épreuve d'activité qu'il tient (une
 * séance de concentration…), pour qu'il publie dans l'activité les documents
 * de travail de la séance. La tâche est faite quand il a publié.
 *
 * Une épreuve est un événement de l'Agenda : il pose une séance par classe
 * des membres, la tâche ne compte qu'une fois. Ses épreuves d'un même groupe
 * et d'une même matière se suivent : la deuxième demande une deuxième
 * publication. Une publication programmée compte ; une retirée, non.
 */
import type { Sql } from 'postgres';

export interface EpreuveDActivite {
  periodeId: string;
  cohorteId: string;
  /** Le nom de l'activité. */
  activite: string;
  /** Heure murale, `AAAA-MM-JJ HH:MM:SS`. */
  debut: string;
  matiere: string | null;
  salle: string | null;
  /** Son rang parmi ses épreuves du groupe dans la matière, depuis la première. */
  rang: number;
  /** Ses publications dans l'activité, dans la matière. */
  publications: number;
}

export async function epreuvesDActivite(sql: Sql, l: { depuis: string; jusqua: string; responsable: string }): Promise<EpreuveDActivite[]> {
  const lignes = await sql<EpreuveDActivite[]>`
    WITH tenues AS (
      SELECT DISTINCT ON (s.periode_id)
             s.periode_id, s.cohorte_id, s.matiere_id, s.salle, s.debut
        FROM seances s
        LEFT JOIN affectations a ON a.classe_id = s.classe_id AND a.matiere_id = s.matiere_id AND a.annee = s.annee
       WHERE s.type = 'activite' AND s.cohorte_id IS NOT NULL AND s.periode_id IS NOT NULL
         AND COALESCE(s.remplacant_id, a.personne_id) = ${l.responsable}
         -- Publiée par l'Agenda (0.20.10) : avant, l'épreuve ne réclame rien.
         AND EXISTS (SELECT 1 FROM periodes pp WHERE pp.id = s.periode_id AND pp.publiee_le IS NOT NULL)
       ORDER BY s.periode_id, s.debut
    ), rangees AS (
      SELECT t.*, row_number() OVER (PARTITION BY t.cohorte_id, t.matiere_id ORDER BY t.debut, t.periode_id)::int AS rang
        FROM tenues t
    )
    SELECT r.periode_id AS "periodeId",
           r.cohorte_id AS "cohorteId",
           k.nom AS activite,
           to_char(r.debut, 'YYYY-MM-DD HH24:MI:SS') AS debut,
           m.nom AS matiere,
           r.salle,
           r.rang,
           (SELECT count(*)::int
              FROM lms_publications p
              JOIN lms_publications_cohortes pc ON pc.publication_id = p.id AND pc.cohorte_id = r.cohorte_id
              JOIN personnes moi ON moi.id = ${l.responsable} AND lower(moi.email) = lower(p.auteur)
             WHERE p.retiree_le IS NULL
               AND (p.publiee_le IS NOT NULL OR p.programmee_pour IS NOT NULL)
               AND (r.matiere_id IS NULL OR p.matiere_id = r.matiere_id)) AS publications
      FROM rangees r
      JOIN cohortes k ON k.id = r.cohorte_id
      LEFT JOIN matieres m ON m.id = r.matiere_id
     WHERE r.debut >= ${l.depuis}::text::timestamp AND r.debut < ${l.jusqua}::text::timestamp
     ORDER BY r.debut
  `;
  return [...lignes];
}
