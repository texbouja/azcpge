/**
 * **Le rappel du programme de colle**, le vendredi soir — une tâche du
 * socle (0.28, lot 6), sur le modèle du rappel du cahier. La décision est
 * pure et éprouvée ailleurs (`lib/lms/programme-rappel.ts`). Les comptes de
 * démonstration n'en reçoivent pas.
 */
import { courrierDuRappel, rappelsDuProgramme, semaineDuRappel } from '@/lib/lms/programme-rappel';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { coursDuProgramme } from '@/lib/taches-dues/programme';
import { expedierCourrier } from '@/lib/sis/courrier';
import type { ContexteDeTache } from '@/lib/taches/rappel-appel';
import { HEURE_DU_SOIR, miseEnServiceDe } from '@/lib/taches-dues/reglages';

/** L'heure murale du rappel : celle du cahier. */
const HEURE = HEURE_DU_SOIR;

/** Rend le nombre de professeurs rappelés. `origine` : l'adresse publique du socle. */
export async function rappelerLeProgramme({ sql, creds, pourDeVrai, journal }: ContexteDeTache, origine: string): Promise<number> {
  const [config] = await sql`SELECT valeur FROM parametres WHERE cle = 'fuseau'`;
  const fuseau = config?.valeur as string | undefined;
  if (!fuseau) throw new Error('Le fuseau du centre n’est pas configuré. Rien ne se calcule sans lui.');
  // Avant la mise en service (0107), les professeurs n'avaient pas d'accès : rien ne se réclame.
  const lancement = await miseEnServiceDe(sql);
  if (lancement && jourDuCentre(new Date(), fuseau) < lancement) {
    journal(`Avant la mise en service (${lancement}) : rien ne part.`);
    return 0;
  }

  const maintenant = new Date();
  const semaine = semaineDuRappel(maintenant, fuseau);
  const annee = anneeScolaire(semaine);

  /** Les cours de la semaine visée (`lib/taches-dues/programme.ts`), lus aussi par *Mes tâches* (0.29). */
  const lignes = await coursDuProgramme(sql, { semaine, annee });

  const { moment, parDestinataire } = rappelsDuProgramme(lignes, { fuseau, maintenant, heure: HEURE });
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
