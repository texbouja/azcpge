/**
 * **Les rapports de colle à rendre complets** — ce que le rappel du samedi
 * réclame et ce que *Mes tâches* montre (0.29, lot 1). Par colleur de la voie
 * de fin de semaine : les évaluations de la semaine dont le rapport n'est pas
 * parti, absents exceptés.
 */
import type { Sql } from 'postgres';

export interface RapportsDuColleur {
  id: string;
  email: string | null;
  rapports: number;
  rappelLe: Date | null;
}

export interface LectureDesRapports {
  /** Le lundi de la semaine, jour mural. */
  semaine: string;
  responsable?: string;
  avecDemonstration?: boolean;
}

export async function rapportsACompleter(sql: Sql, l: LectureDesRapports): Promise<RapportsDuColleur[]> {
  const lignes = await sql<RapportsDuColleur[]>`
    SELECT p.id, p.email, count(*)::int AS rapports, max(r.envoye_le) AS "rappelLe"
      FROM colles_evaluations e
      JOIN seances s ON s.creneau_colle_id = e.creneau_id
                    AND s.debut >= e.semaine::timestamp AND s.debut < e.semaine::timestamp + interval '7 days'
      JOIN personnes p ON p.id = s.colleur_id
      LEFT JOIN colles_voies v ON v.personne_id = p.id
      LEFT JOIN presences pr ON pr.seance_id = s.id AND pr.personne_id = e.eleve_id AND pr.presence = 'absent'
      LEFT JOIN colles_rapports_rappels r ON r.personne_id = p.id AND r.semaine = ${l.semaine}::text::date
     WHERE e.semaine = ${l.semaine}::text::date AND e.rapport_envoye_le IS NULL AND pr.id IS NULL
       AND COALESCE(v.voie, 'fin_de_semaine') = 'fin_de_semaine'
       ${l.avecDemonstration ? sql`` : sql`AND NOT p.demonstration`}
       ${l.responsable ? sql`AND p.id = ${l.responsable}` : sql``}
     GROUP BY p.id, p.email
  `;
  return [...lignes];
}
