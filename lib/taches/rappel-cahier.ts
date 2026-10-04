/**
 * **Le rappel du cahier de textes**, le soir — une tâche du centre (0.25),
 * rangée ici au chantier 0.15 avec le rappel d'appel, pour les mêmes raisons
 * (`lib/taches/rappel-appel.ts`). La décision reste pure et éprouvée
 * ailleurs (`lib/lms/cahier-rappel.ts`).
 */
import { rappelsDuSoir, courrierDuSoir } from '@/lib/lms/cahier-rappel';
import { jourDuCentre } from '@/lib/sis/horloge';
import { jourDecale } from '@/lib/sis/recurrence';
import { seancesDuCahier } from '@/lib/taches-dues/cahier';
import { expedierCourrier } from '@/lib/sis/courrier';
import type { ContexteDeTache } from '@/lib/taches/rappel-appel';
import { HEURE_DU_SOIR, miseEnServiceDe } from '@/lib/taches-dues/reglages';

/** L'heure murale du rappel, le soir. */
const HEURE = HEURE_DU_SOIR;

/** Rend le nombre de professeurs rappelés. `origine` : l'adresse publique du socle. */
export async function rappelerLeCahier({ sql, creds, pourDeVrai, journal }: ContexteDeTache, origine: string): Promise<number> {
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
  const aujourdhui = jourDuCentre(maintenant, fuseau);

  /**
   * Les séances de cours et de TP **du jour du centre**, bornées en heures
   * murales (`lib/taches-dues/cahier.ts`) : la lecture que *Mes tâches* fait
   * aussi (0.29).
   */
  const lignes = await seancesDuCahier(sql, { depuis: `${aujourdhui} 00:00:00`, jusqua: `${jourDecale(aujourdhui, 1)} 00:00:00` });

  const { parDestinataire, ecartees, heureVenue } = rappelsDuSoir(lignes, { fuseau, maintenant, heure: HEURE });
  const nombre = parDestinataire.reduce((n, d) => n + d.seances.length, 0);
  journal(`${lignes.length} séance(s) aujourd’hui — ${nombre} sans entrée, ${parDestinataire.length} professeur(s) à rappeler.`);
  for (const motif of new Set(ecartees.map((e) => e.motif))) {
    journal(`  · ${ecartees.filter((e) => e.motif === motif).length} écartée(s) : ${motif}`);
  }
  if (!heureVenue) journal(`  · avant ${HEURE} : rien ne part.`);
  if (parDestinataire.length === 0) return 0;

  const lien = `${origine}/lms`;
  if (!pourDeVrai) {
    for (const d of parDestinataire) journal(`  → ${d.email} : ${courrierDuSoir(d.seances, lien).sujet}`);
    journal('Rien n’a été envoyé.');
    return 0;
  }

  let partis = 0;
  for (const d of parDestinataire) {
    try {
      await expedierCourrier(creds, { destinataire: d.email, ...courrierDuSoir(d.seances, lien), lien: '/lms' });
      // La marque se pose après l'envoi, jamais avant.
      for (const s of d.seances) {
        await sql`INSERT INTO cahier_rappels (seance_id, envoye_le) VALUES (${s.id}, now()) ON CONFLICT DO NOTHING`;
      }
      await sql`
        INSERT INTO traces (id, sujet_id, role, genre, objet, objet_id, detail)
        VALUES (gen_random_uuid()::text, ${creds.username}, 'service', 'ecriture',
                'rappel_cahier', ${d.seances[0].id}, ${`${d.seances.length} séance(s) → ${d.email}`})
      `;
      partis += 1;
      journal(`  ✓ ${d.email} — ${d.seances.length} séance(s)`);
    } catch (erreur) {
      // Une boîte pleine ne prive pas de rappel les professeurs qui suivent.
      journal(`  ✗ ${d.email} : ${erreur instanceof Error ? erreur.message : String(erreur)}`);
    }
  }
  journal(`${partis} rappel(s) parti(s).`);
  return partis;
}
