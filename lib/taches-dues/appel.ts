/**
 * **Les séances et leur appel** — ce que *Mes tâches* montre (0.29, lot 1).
 *
 * Les bornes sont des **heures murales** du centre, jamais `now()` : la base
 * tourne en UTC, et comparer un début mural à l'heure de la session
 * empruntait son fuseau (journal 0.29, 4 oct.).
 */
import type { Sql } from 'postgres';

export interface SeanceDeLAppel {
  id: string;
  /** Heure murale, `AAAA-MM-JJ HH:MM:SS`. */
  debut: string;
  appelLe: Date | null;
  classeId: string;
  classe: string;
  matiere: string | null;
  /** Qui tient la séance : le remplaçant s'il y en a un, sinon l'affectation. */
  destinataireId: string | null;
  destinataireEmail: string | null;
  prenom: string | null;
  nom: string | null;
  /** La feuille d'une séance TIPE (0.90) : l'id de son encadrant, ou `sans`. */
  feuille?: string | null;
  /** Une épreuve d'activité (15 nov. 2026) : son événement et son activité — un appel pour toutes ses classes. */
  periodeId?: string | null;
  activite?: string | null;
}

export interface LectureDesAppels {
  /** Heures murales : `debut >= depuis` et `debut < jusqua`. */
  depuis: string;
  jusqua: string;
  /** Les seules séances que tient cette personne. */
  responsable?: string;
}

export async function seancesDeLAppel(sql: Sql, l: LectureDesAppels): Promise<SeanceDeLAppel[]> {
  const lignes = await sql<SeanceDeLAppel[]>`
    SELECT s.id,
           to_char(s.debut, 'YYYY-MM-DD HH24:MI:SS') AS debut,
           s.appel_le        AS "appelLe",
           s.classe_id       AS "classeId",
           c.nom             AS classe,
           m.nom             AS matiere,
           COALESCE(s.remplacant_id, a.personne_id) AS "destinataireId",
           p.email           AS "destinataireEmail",
           p.prenom, p.nom,
           CASE WHEN s.type = 'activite' THEN s.periode_id END AS "periodeId",
           CASE WHEN s.type = 'activite' THEN k.nom END AS activite
      FROM seances s
      JOIN classes c ON c.id = s.classe_id
      LEFT JOIN cohortes k ON k.id = s.cohorte_id
      LEFT JOIN matieres m ON m.id = s.matiere_id
      LEFT JOIN affectations a
             ON a.classe_id = s.classe_id
            AND a.matiere_id = s.matiere_id
            AND a.annee = s.annee
      LEFT JOIN personnes p ON p.id = COALESCE(s.remplacant_id, a.personne_id)
     -- Et les séances d'activité — une concentration (15 nov. 2026) : leur encadrant les tient.
     WHERE s.type IN ('cours', 'td', 'tp', 'activite')
       -- Une épreuve d'activité, publiée seulement (0.20.10).
       AND (s.type <> 'activite' OR EXISTS (SELECT 1 FROM periodes pp WHERE pp.id = s.periode_id AND pp.publiee_le IS NOT NULL))
       AND s.debut >= ${l.depuis}::text::timestamp
       AND s.debut < ${l.jusqua}::text::timestamp
       ${l.responsable ? sql`AND COALESCE(s.remplacant_id, a.personne_id) = ${l.responsable}` : sql``}
     ORDER BY s.debut
  `;
  return [...lignes, ...(await feuillesTipeDeLAppel(sql, l))].sort((a, b) => a.debut.localeCompare(b.debut));
}

/**
 * **Les feuilles de la séance TIPE** (0.90, lot 5) : une par encadrant qui a
 * des élèves dans la classe, à lui ; et *Sans encadrant*, aux encadrants
 * par défaut de la classe, tant qu'un élève n'est pas coché. Chacune se
 * valide à part (`tipe_feuilles`).
 */
async function feuillesTipeDeLAppel(sql: Sql, l: LectureDesAppels): Promise<SeanceDeLAppel[]> {
  const lignes = await sql<SeanceDeLAppel[]>`
    WITH s AS (
      SELECT s.id, s.debut, s.classe_id, s.annee, c.nom AS classe
        FROM seances s
        JOIN classes c ON c.id = s.classe_id
       WHERE s.type = 'tipe'
         AND s.debut >= ${l.depuis}::text::timestamp
         AND s.debut < ${l.jusqua}::text::timestamp
    ), f AS (
      SELECT DISTINCT s.id AS seance_id, COALESCE(ts.encadrant_id, 'sans') AS feuille
        FROM s
        JOIN inscriptions i ON i.classe_id = s.classe_id AND i.annee = s.annee
        LEFT JOIN tipe_sujets ts ON ts.eleve_id = i.personne_id AND ts.annee = s.annee
    ), d AS (
      SELECT f.seance_id, f.feuille, f.feuille AS destinataire FROM f WHERE f.feuille <> 'sans'
      UNION
      SELECT f.seance_id, f.feuille, a.personne_id
        FROM f
        JOIN s ON s.id = f.seance_id
        JOIN affectations a ON a.classe_id = s.classe_id AND a.annee = s.annee
        JOIN matieres m ON m.id = a.matiere_id AND m.tipe
       WHERE f.feuille = 'sans'
    )
    SELECT s.id,
           to_char(s.debut, 'YYYY-MM-DD HH24:MI:SS') AS debut,
           tf.appel_le     AS "appelLe",
           s.classe_id     AS "classeId",
           s.classe,
           'TIPE'          AS matiere,
           d.destinataire  AS "destinataireId",
           p.email         AS "destinataireEmail",
           p.prenom, p.nom,
           d.feuille
      FROM d
      JOIN s ON s.id = d.seance_id
      LEFT JOIN tipe_feuilles tf ON tf.seance_id = d.seance_id AND tf.feuille = d.feuille
      LEFT JOIN personnes p ON p.id = d.destinataire
     WHERE TRUE ${l.responsable ? sql`AND d.destinataire = ${l.responsable}` : sql``}
     ORDER BY s.debut
  `;
  return [...lignes];
}
