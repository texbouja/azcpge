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
import { jourDuCentre } from '@/lib/sis/horloge';
import { rapportsACompleter, type RapportsDuColleur } from '@/lib/taches-dues/rapports';
import type { ContexteDeTache } from '@/lib/taches/rappel-appel';
import { miseEnServiceDe } from '@/lib/taches-dues/reglages';

export async function rappelerLesRapports({ sql, creds, pourDeVrai, journal }: ContexteDeTache, origine: string): Promise<number> {
  const [config] = await sql`SELECT valeur FROM parametres WHERE cle = 'fuseau'`;
  const fuseau = config?.valeur as string | undefined;
  if (!fuseau) throw new Error('Le fuseau du centre n’est pas configuré. Rien ne se calcule sans lui.');
  // Avant la mise en service (0107), les professeurs n'avaient pas d'accès : rien ne se réclame.
  const lancement = await miseEnServiceDe(sql);
  if (lancement && jourDuCentre(new Date(), fuseau) < lancement) {
    journal(`Avant la mise en service (${lancement}) : rien ne part.`);
    return 0;
  }

  const { moment, semaine } = momentDuRappel(new Date(), fuseau);
  if (!moment) {
    journal(`Semaine du ${semaine} : hors du samedi après-midi et du dimanche, rien ne part.`);
    return 0;
  }

  // La lecture de *Mes tâches* (0.29) ; le rappel ne part qu'une fois, et qu'à une adresse.
  const colleurs = (await rapportsACompleter(sql, { semaine })).filter(
    (c): c is RapportsDuColleur & { email: string } => !c.rappelLe && !!c.email
  );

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
