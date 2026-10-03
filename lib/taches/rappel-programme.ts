/**
 * **Le rappel du programme de colle**, le vendredi soir — une tâche du
 * socle (0.28, lot 6), sur le modèle du rappel du cahier. La décision est
 * pure et éprouvée ailleurs (`lib/lms/programme-rappel.ts`). Les comptes de
 * démonstration n'en reçoivent pas.
 */
import { courrierDuRappel, rappelsDuProgramme, semaineDuRappel } from '@/lib/lms/programme-rappel';
import { anneeScolaire } from '@/lib/sis/horloge';
import { jourDecale } from '@/lib/sis/recurrence';
import { expedierCourrier } from '@/lib/sis/courrier';
import type { ContexteDeTache } from '@/lib/taches/rappel-appel';

/** L'heure murale du rappel : celle du cahier. */
const HEURE = process.env.RAPPEL_CAHIER_HEURE ?? '19:00';

/** Rend le nombre de professeurs rappelés. `origine` : l'adresse publique du socle. */
export async function rappelerLeProgramme({ sql, creds, pourDeVrai, journal }: ContexteDeTache, origine: string): Promise<number> {
  const [config] = await sql`SELECT valeur FROM parametres WHERE cle = 'fuseau'`;
  const fuseau = config?.valeur as string | undefined;
  if (!fuseau) throw new Error('Le fuseau du centre n’est pas configuré. Rien ne se calcule sans lui.');

  const maintenant = new Date();
  const semaine = semaineDuRappel(maintenant, fuseau);
  const annee = anneeScolaire(semaine);

  /**
   * Les cours d'un professeur dont la classe a des colles de la matière au
   * colloscope ; des colles **la semaine visée**, ce sont des séances posées
   * par l'intégration du colloscope.
   */
  const lignes = await sql`
    SELECT DISTINCT a.classe_id AS "classeId", a.matiere_id AS "matiereId", c.nom AS classe, m.nom AS matiere, p.email,
           EXISTS (SELECT 1 FROM seances s
                    WHERE s.classe_id = a.classe_id AND s.matiere_id = a.matiere_id AND s.creneau_colle_id IS NOT NULL
                      AND s.debut >= ${`${semaine} 00:00:00`}::timestamp
                      AND s.debut <  ${`${jourDecale(semaine, 7)} 00:00:00`}::timestamp) AS "aDesColles",
           (ps.classe_id IS NOT NULL) AS "aUnProgramme",
           r.envoye_le AS "rappelLe"
      FROM affectations a
      JOIN classes c ON c.id = a.classe_id
      JOIN matieres m ON m.id = a.matiere_id
      JOIN personnes p ON p.id = a.personne_id
      LEFT JOIN colles_programmes_semaine ps ON ps.classe_id = a.classe_id AND ps.matiere_id = a.matiere_id AND ps.semaine = ${semaine}::date
      LEFT JOIN colles_programmes_rappels r ON r.classe_id = a.classe_id AND r.matiere_id = a.matiere_id AND r.semaine = ${semaine}::date
     WHERE a.annee = ${annee} AND a.matiere_id IS NOT NULL
       -- La démonstration n'écrit à personne (0.16) : ses adresses sont fictives.
       AND NOT p.demonstration AND NOT c.demonstration
  `;

  const { moment, parDestinataire } = rappelsDuProgramme(lignes as unknown as Parameters<typeof rappelsDuProgramme>[0], { fuseau, maintenant, heure: HEURE });
  const aRappeler = parDestinataire.reduce((n, d) => n + d.cours.length, 0);
  journal(`Semaine du ${semaine} : ${lignes.length} cours, ${aRappeler} sans programme, ${parDestinataire.length} professeur(s) à rappeler.`);
  if (!moment) journal(`  · hors du vendredi soir (${HEURE}) et du samedi : rien ne part.`);
  if (parDestinataire.length === 0) return 0;

  const lien = `${origine}/lms/colles/programme`;
  if (!pourDeVrai) {
    for (const d of parDestinataire) journal(`  → ${d.email} : ${courrierDuRappel(d.cours, semaine, lien).sujet}`);
    journal('Rien n’a été envoyé.');
    return 0;
  }

  let partis = 0;
  for (const d of parDestinataire) {
    try {
      await expedierCourrier(creds, { destinataire: d.email, ...courrierDuRappel(d.cours, semaine, lien), lien: '/lms/colles/programme' });
      // La marque se pose après l'envoi, jamais avant.
      for (const c of d.cours) {
        await sql`INSERT INTO colles_programmes_rappels (classe_id, matiere_id, semaine, envoye_le) VALUES (${c.classeId}, ${c.matiereId}, ${semaine}::date, now()) ON CONFLICT DO NOTHING`;
      }
      await sql`
        INSERT INTO traces (id, sujet_id, role, genre, objet, objet_id, detail)
        VALUES (gen_random_uuid()::text, ${creds.username}, 'service', 'ecriture',
                'rappel_programme', ${`${semaine}`}, ${`${d.cours.length} cours → ${d.email}`})
      `;
      partis += 1;
      journal(`  ✓ ${d.email} — ${d.cours.length} cours`);
    } catch (erreur) {
      journal(`  ✗ ${d.email} : ${erreur instanceof Error ? erreur.message : String(erreur)}`);
    }
  }
  journal(`${partis} rappel(s) parti(s).`);
  return partis;
}
