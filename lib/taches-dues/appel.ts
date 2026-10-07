/**
 * **Les séances sans appel** — ce que le rappel d'appel réclame et ce que
 * *Mes tâches* montre (0.29, lot 1). Une seule lecture pour les deux : le
 * courrier et la liste ne peuvent pas se contredire.
 *
 * Les bornes sont des **heures murales** du centre, jamais `now()` : la base
 * tourne en UTC, et comparer un début mural à l'heure de la session
 * empruntait son fuseau (journal 0.29, 4 oct.).
 */
import type { Sql } from 'postgres';

export interface SeanceSansAppel {
  id: string;
  /** Heure murale, `AAAA-MM-JJ HH:MM:SS`. */
  debut: string;
  appelLe: Date | null;
  rappelAppelLe: Date | null;
  classeId: string;
  classe: string;
  matiere: string | null;
  /** Qui tient la séance : le remplaçant s'il y en a un, sinon l'affectation. */
  destinataireId: string | null;
  destinataireEmail: string | null;
  prenom: string | null;
  nom: string | null;
}

export interface LectureDesAppels {
  /** Heures murales : `debut >= depuis` et `debut < jusqua`. */
  depuis: string;
  jusqua: string;
  /** Les seules séances que tient cette personne. */
  responsable?: string;
  /** Les rappels n'écrivent pas à la démonstration ; la liste de ses comptes, si. */
  avecDemonstration?: boolean;
  /** Le rappel ne relit pas ce qu'il a déjà réclamé (l'index partiel porte ce filtre). */
  sansRappel?: boolean;
  /** Les séances dont l'appel est fait aussi : *Mes tâches* les montre terminées (0.29.1). */
  avecFaits?: boolean;
}

export async function seancesSansAppel(sql: Sql, l: LectureDesAppels): Promise<SeanceSansAppel[]> {
  const lignes = await sql<SeanceSansAppel[]>`
    SELECT s.id,
           to_char(s.debut, 'YYYY-MM-DD HH24:MI:SS') AS debut,
           s.appel_le        AS "appelLe",
           s.rappel_appel_le AS "rappelAppelLe",
           s.classe_id       AS "classeId",
           c.nom             AS classe,
           m.nom             AS matiere,
           COALESCE(s.remplacant_id, a.personne_id) AS "destinataireId",
           p.email           AS "destinataireEmail",
           p.prenom, p.nom
      FROM seances s
      JOIN classes c ON c.id = s.classe_id
      LEFT JOIN matieres m ON m.id = s.matiere_id
      LEFT JOIN affectations a
             ON a.classe_id = s.classe_id
            AND a.matiere_id = s.matiere_id
            AND a.annee = s.annee
      LEFT JOIN personnes p ON p.id = COALESCE(s.remplacant_id, a.personne_id)
     WHERE ${l.avecFaits ? sql`TRUE` : sql`s.appel_le IS NULL`}
       AND s.type IN ('cours', 'td', 'tp')
       AND s.debut >= ${l.depuis}::text::timestamp
       AND s.debut < ${l.jusqua}::text::timestamp
       ${l.avecDemonstration ? sql`` : sql`AND NOT c.demonstration`}
       ${l.sansRappel ? sql`AND s.rappel_appel_le IS NULL` : sql``}
       ${l.responsable ? sql`AND COALESCE(s.remplacant_id, a.personne_id) = ${l.responsable}` : sql``}
     ORDER BY s.debut
  `;
  return [...lignes];
}
