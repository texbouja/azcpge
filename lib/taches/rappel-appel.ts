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

export interface ContexteDeTache {
  sql: Sql;
  creds: StalwartCredentials;
  /** Sans lui, la tâche dit ce qu'elle ferait et n'envoie rien. */
  pourDeVrai: boolean;
  journal: (ligne: string) => void;
}

/** Le délai avant de réclamer, et la fenêtre au-delà de laquelle on renonce. */
const DELAI_MINUTES = Number(process.env.RAPPEL_DELAI_MINUTES ?? 30);
const FENETRE_HEURES = Number(process.env.RAPPEL_FENETRE_HEURES ?? 6);

interface Ligne {
  id: string;
  debut: string;
  appelLe: Date | null;
  rappelAppelLe: Date | null;
  classe: string;
  matiere: string | null;
  destinataireId: string | null;
  destinataireEmail: string | null;
  prenom: string | null;
  nom: string | null;
}

/** Rend le nombre de rappels partis. Jette si le fuseau du centre manque. */
export async function rappelerLAppel({ sql, creds, pourDeVrai, journal }: ContexteDeTache): Promise<number> {
  const [config] = await sql`SELECT valeur FROM parametres WHERE cle = 'fuseau'`;
  const fuseau = config?.valeur as string | undefined;
  if (!fuseau) throw new Error('Le fuseau du centre n’est pas configuré. Rien ne se calcule sans lui.');

  /**
   * **L'index partiel porte exactement cette requête** : les séances
   * commencées, sans appel, sans rappel. Le destinataire, c'est **le
   * remplaçant s'il y en a un**, sinon celui que l'affectation désigne : un
   * remplaçant qui tient la séance est celui qui a les élèves devant lui.
   */
  const lignes = await sql<Ligne[]>`
    SELECT s.id,
           to_char(s.debut, 'YYYY-MM-DD HH24:MI:SS') AS debut,
           s.appel_le        AS "appelLe",
           s.rappel_appel_le AS "rappelAppelLe",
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
     WHERE s.appel_le IS NULL
       -- La démonstration n'écrit à personne (0.16) : ses adresses sont fictives.
       AND s.classe_id NOT IN (SELECT id FROM classes WHERE demonstration)
       AND s.rappel_appel_le IS NULL
       AND s.debut > (now() - make_interval(hours => ${FENETRE_HEURES + 1}))
       AND s.debut < now()
       AND s.type IN ('cours', 'td', 'tp')
  `;

  const { aRappeler, ecartees } = seancesARappeler<Ligne>([...lignes], {
    fuseau,
    delaiMinutes: DELAI_MINUTES,
    fenetreHeures: FENETRE_HEURES,
    maintenant: new Date()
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
