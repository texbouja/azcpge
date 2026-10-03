/**
 * **Le rappel des rapports de colle**, le samedi 14 h passé — une tâche du
 * socle (0.22.2, lot 5), sur le modèle du rappel du programme. La décision
 * est pure et éprouvée ailleurs (`lib/lms/rapports-rappel.ts`).
 *
 * Au colleur de la voie de fin de semaine dont des rapports de la semaine
 * n'ont pas été rendus complets ; une fois par semaine
 * (`colles_rapports_rappels`). Les comptes de démonstration n'en reçoivent pas.
 */
import { courrierDuRappel, momentDuRappel } from '@/lib/lms/rapports-rappel';
import { expedierCourrier } from '@/lib/sis/courrier';
import type { ContexteDeTache } from '@/lib/taches/rappel-appel';

export async function rappelerLesRapports({ sql, creds, pourDeVrai, journal }: ContexteDeTache, origine: string): Promise<number> {
  const [config] = await sql`SELECT valeur FROM parametres WHERE cle = 'fuseau'`;
  const fuseau = config?.valeur as string | undefined;
  if (!fuseau) throw new Error('Le fuseau du centre n’est pas configuré. Rien ne se calcule sans lui.');

  const { moment, semaine } = momentDuRappel(new Date(), fuseau);
  if (!moment) {
    journal(`Semaine du ${semaine} : hors du samedi après-midi et du dimanche, rien ne part.`);
    return 0;
  }

  const colleurs = (await sql`
    SELECT p.id, p.email, count(*)::int AS rapports
      FROM colles_evaluations e
      JOIN seances s ON s.creneau_colle_id = e.creneau_id
                    AND s.debut >= e.semaine::timestamp AND s.debut < e.semaine::timestamp + interval '7 days'
      JOIN personnes p ON p.id = s.colleur_id
      LEFT JOIN colles_voies v ON v.personne_id = p.id
      LEFT JOIN presences pr ON pr.seance_id = s.id AND pr.personne_id = e.eleve_id AND pr.presence = 'absent'
      LEFT JOIN colles_rapports_rappels r ON r.personne_id = p.id AND r.semaine = ${semaine}::date
     WHERE e.semaine = ${semaine}::date AND e.rapport_envoye_le IS NULL AND pr.id IS NULL
       AND COALESCE(v.voie, 'fin_de_semaine') = 'fin_de_semaine'
       AND r.personne_id IS NULL AND NOT p.demonstration AND p.email IS NOT NULL
     GROUP BY p.id, p.email
  `) as unknown as Array<{ id: string; email: string; rapports: number }>;

  journal(`Semaine du ${semaine} : ${colleurs.length} colleur(s) à rappeler.`);
  const lien = `${origine}/lms/colles`;
  if (!pourDeVrai) {
    for (const c of colleurs) journal(`  → ${c.email} : ${c.rapports} rapport(s)`);
    journal('Rien n’a été envoyé.');
    return 0;
  }

  let partis = 0;
  for (const c of colleurs) {
    try {
      await expedierCourrier(creds, { destinataire: c.email, ...courrierDuRappel(c.rapports, semaine, lien), lien: '/lms/colles' });
      // La marque se pose après l'envoi, jamais avant.
      await sql`INSERT INTO colles_rapports_rappels (personne_id, semaine, envoye_le) VALUES (${c.id}, ${semaine}::date, now()) ON CONFLICT DO NOTHING`;
      await sql`
        INSERT INTO traces (id, sujet_id, role, genre, objet, objet_id, detail)
        VALUES (gen_random_uuid()::text, ${creds.username}, 'service', 'ecriture',
                'rappel_rapports', ${semaine}, ${`${c.rapports} rapport(s) → ${c.email}`})
      `;
      partis += 1;
      journal(`  ✓ ${c.email} — ${c.rapports} rapport(s)`);
    } catch (erreur) {
      journal(`  ✗ ${c.email} : ${erreur instanceof Error ? erreur.message : String(erreur)}`);
    }
  }
  journal(`${partis} rappel(s) parti(s).`);
  return partis;
}
