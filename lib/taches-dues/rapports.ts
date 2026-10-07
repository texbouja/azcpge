/**
 * **Les rapports de colle de la semaine** — ce que *Mes tâches* montre
 * (0.29, lot 1). Par colleur de la voie de fin de semaine : les évaluations
 * de la semaine, absents exceptés, et combien n'ont pas encore leur rapport
 * parti.
 */
import type { Sql } from 'postgres';

export interface RapportsDuColleur {
  id: string;
  email: string | null;
  /** Les rapports qui restent à partir. */
  rapports: number;
  /** Tous les rapports de la semaine, partis compris. */
  total: number;
}

export interface LectureDesRapports {
  /** Le lundi de la semaine, jour mural. */
  semaine: string;
  responsable?: string;
  avecDemonstration?: boolean;
}

export async function rapportsDeLaSemaine(sql: Sql, l: LectureDesRapports): Promise<RapportsDuColleur[]> {
  const lignes = await sql<RapportsDuColleur[]>`
    SELECT p.id, p.email,
           count(*) FILTER (WHERE e.rapport_envoye_le IS NULL)::int AS rapports,
           count(*)::int AS total
      FROM colles_evaluations e
      JOIN seances s ON s.creneau_colle_id = e.creneau_id
                    AND s.debut >= e.semaine::timestamp AND s.debut < e.semaine::timestamp + interval '7 days'
      JOIN personnes p ON p.id = s.colleur_id
      LEFT JOIN colles_voies v ON v.personne_id = p.id
      LEFT JOIN presences pr ON pr.seance_id = s.id AND pr.personne_id = e.eleve_id AND pr.presence = 'absent'
     WHERE e.semaine = ${l.semaine}::text::date AND pr.id IS NULL
       AND COALESCE(v.voie, 'fin_de_semaine') = 'fin_de_semaine'
       ${l.avecDemonstration ? sql`` : sql`AND NOT p.demonstration`}
       ${l.responsable ? sql`AND p.id = ${l.responsable}` : sql``}
     GROUP BY p.id, p.email
  `;
  return [...lignes];
}
