/**
 * **Le rappel d'appel** — une tâche du centre, sans personne derrière
 * (`FOUNDATIONS.md` : les machines agissent au nom d'un compte du centre).
 *
 * Né dans `scripts/rappeler-l-appel.mjs`, rangé ici au chantier 0.15 pour que
 * le script (mot de passe de `sisadmin@`, avant le basculement) et la tâche du
 * socle (`/api/taches/rappel-appel`, jeton signé par le socle) exécutent la
 * même chose. La décision reste pure et éprouvée ailleurs
 * (`lib/sis/rappel-appel.ts`) : ceci lui porte des lignes et exécute son
 * verdict, rien de plus.
 */
import type { Sql } from 'postgres';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';
import { seancesARappeler } from '@/lib/sis/rappel-appel';
import { expedierCourrier } from '@/lib/sis/courrier';
import { heureMuraleDuCentre, jourDuCentre } from '@/lib/sis/horloge';
import { seancesSansAppel, type SeanceSansAppel } from '@/lib/taches-dues/appel';
import { DELAI_APPEL_MINUTES, FENETRE_APPEL_HEURES, miseEnServiceDe, apresLaMiseEnService } from '@/lib/taches-dues/reglages';

export interface ContexteDeTache {
  sql: Sql;
  creds: StalwartCredentials;
  /** Sans lui, la tâche dit ce qu'elle ferait et n'envoie rien. */
  pourDeVrai: boolean;
  journal: (ligne: string) => void;
}

/** Le délai avant de réclamer, et la fenêtre au-delà de laquelle on renonce : ceux de *Mes tâches*. */
const DELAI_MINUTES = DELAI_APPEL_MINUTES;
const FENETRE_HEURES = FENETRE_APPEL_HEURES;

/** Rend le nombre de rappels partis. Jette si le fuseau du centre manque. */
export async function rappelerLAppel({ sql, creds, pourDeVrai, journal }: ContexteDeTache): Promise<number> {
  const [config] = await sql`SELECT valeur FROM parametres WHERE cle = 'fuseau'`;
  const fuseau = config?.valeur as string | undefined;
  if (!fuseau) throw new Error('Le fuseau du centre n’est pas configuré. Rien ne se calcule sans lui.');
  // Avant la mise en service (0107), les professeurs n'avaient pas d'accès : rien ne se réclame.
  const lancement = await miseEnServiceDe(sql);
  if (lancement && jourDuCentre(new Date(), fuseau) < lancement) {
    journal(`Avant la mise en service (${lancement}) : rien ne part.`);
    return 0;
  }

  /**
   * Les séances commencées, sans appel, sans rappel, bornées en **heures
   * murales** du centre (`lib/taches-dues/appel.ts`) : la lecture que *Mes
   * tâches* fait aussi (0.29).
   */
  const maintenant = new Date();
  const lignes = await seancesSansAppel(sql, {
    depuis: apresLaMiseEnService(heureMuraleDuCentre(new Date(maintenant.getTime() - (FENETRE_HEURES + 1) * 3600000), fuseau), lancement),
    jusqua: heureMuraleDuCentre(maintenant, fuseau),
    sansRappel: true
  });

  const { aRappeler, ecartees } = seancesARappeler<SeanceSansAppel>(lignes, {
    fuseau,
    delaiMinutes: DELAI_MINUTES,
    fenetreHeures: FENETRE_HEURES,
    maintenant
  });

  journal(`${lignes.length} séance(s) sans appel dans la fenêtre — ${aRappeler.length} à rappeler.`);
  for (const motif of new Set(ecartees.map((e) => e.motif))) {
    journal(`  · ${ecartees.filter((e) => e.motif === motif).length} écartée(s) : ${motif}`);
  }
  if (aRappeler.length === 0) return 0;

  if (!pourDeVrai) {
    for (const s of aRappeler) journal(`  → ${s.destinataireEmail} : ${s.classe} ${s.matiere ?? ''} ${s.debut}`);
    journal('Rien n’a été envoyé.');
    return 0;
  }

  let partis = 0;
  for (const s of aRappeler) {
    if (!s.destinataireEmail) {
      journal(`  ✗ ${s.id} : le destinataire n’a pas d’adresse.`);
      continue;
    }

    const quand = s.debut.slice(11, 16);
    const quoi = [s.classe, s.matiere].filter(Boolean).join(' — ');

    try {
      await expedierCourrier(creds, {
        destinataire: s.destinataireEmail,
        sujet: `Appel non fait : ${quoi} (${quand})`,
        // Court, factuel, sans formule : il sera lu sur l'écran verrouillé d'un téléphone.
        corps: `${quoi}\n${s.debut.slice(0, 10)} à ${quand}\n\nL’appel n’est pas saisi.\n`,
        // La notification du téléphone ouvre l'écran où l'appel se fait (0.04.3).
        lien: '/sis/absences'
      });

      // **La marque se pose après l'envoi, jamais avant** : poser d'abord ferait
      // taire un rappel qui n'est jamais parti, et le professeur paierait la panne.
      await sql`UPDATE seances SET rappel_appel_le = now() WHERE id = ${s.id}`;
      await sql`
        INSERT INTO traces (id, sujet_id, role, genre, objet, objet_id, detail)
        VALUES (gen_random_uuid()::text, ${creds.username}, 'service', 'ecriture',
                'rappel_appel', ${s.id}, ${`${quoi} ${quand} → ${s.destinataireEmail}`})
      `;
      partis += 1;
      journal(`  ✓ ${s.destinataireEmail} — ${quoi} ${quand}`);
    } catch (erreur) {
      // Un échec n'arrête pas les autres : une boîte pleine ne doit pas priver
      // de rappel tous les professeurs qui suivent.
      journal(`  ✗ ${s.id} : ${erreur instanceof Error ? erreur.message : String(erreur)}`);
    }
  }

  journal(`${partis} rappel(s) parti(s).`);
  return partis;
}
