#!/usr/bin/env node
/**
 * **Le rappel d'appel** — sous-chantier 0.04.2, lot 1.
 *
 * Trente minutes après le début d'une séance dont l'appel n'est pas fait,
 * celui qui la tient reçoit un mail.
 *
 * **Pourquoi un mail, et pas une notification.** Un push JMAP ne transporte
 * aucun contenu applicatif (RFC 8620 §7) : il annonce qu'un compte a changé,
 * et le client va lire. Le socle n'abonne que `EmailDelivery`. Le courrier est
 * donc le seul porteur de notification disponible — et il a l'avantage de
 * **dégrader proprement** : sans permission de notification, le message attend
 * dans la boîte au lieu de sonner. Le rappel ne tombe pas, il se tait.
 *
 * **Pourquoi pas une alarme de calendrier.** Stalwart sait en envoyer
 * (`CalendarAlarm`), mais une alarme part à un décalage fixe,
 * inconditionnellement : elle ne peut pas savoir si l'appel a été fait.
 *
 * **Pourquoi une identité de service.** Un rappel automatique n'a personne
 * derrière lui : il ne peut pas emprunter la boîte de qui agit, comme le fait
 * l'invitation. Il part de `sisadmin@mpstar.ma`, dont le mot de passe vit dans
 * `/opt/secrets/comptes/` et nulle part ailleurs.
 *
 *   SIS_DATABASE_URL=… RAPPEL_ADRESSE=… RAPPEL_MOT_DE_PASSE=… \
 *     npx tsx scripts/rappeler-l-appel.mjs [--pour-de-vrai]
 *
 * **`tsx` et non `node`** : le script importe les modules de l'application
 * (`lib/sis/rappel-appel.ts`, `lib/sis/courrier.ts`) pour que la règle ne soit
 * écrite qu'une fois. Node sait dépouiller les types, mais pas résoudre
 * l'alias `@/` du `tsconfig` — `tsx` fait les deux.
 *
 * **Sans `--pour-de-vrai`, il n'envoie rien** et dit ce qu'il aurait fait.
 * C'est le défaut : un script qui écrit au premier lancement ne se relit pas
 * avant d'avoir déjà écrit.
 */
/* eslint-disable no-undef -- script node, hors globals navigateur de l'app */
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RACINE = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const requis = createRequire(join(RACINE, 'package.json'));
const { default: postgres } = await import(requis.resolve('postgres'));

const url = process.env.SIS_DATABASE_URL;
const adresse = process.env.RAPPEL_ADRESSE;
const motDePasse = process.env.RAPPEL_MOT_DE_PASSE;
const serveur = process.env.JMAP_SERVER_URL ?? 'https://mail.mpstar.ma';
const pourDeVrai = process.argv.includes('--pour-de-vrai');

/** Le délai avant de réclamer, et la fenêtre au-delà de laquelle on renonce. */
const DELAI_MINUTES = Number(process.env.RAPPEL_DELAI_MINUTES ?? 30);
const FENETRE_HEURES = Number(process.env.RAPPEL_FENETRE_HEURES ?? 6);

for (const [nom, v] of [
  ['SIS_DATABASE_URL', url],
  ['RAPPEL_ADRESSE', adresse],
  ['RAPPEL_MOT_DE_PASSE', motDePasse]
]) {
  if (!v) {
    console.error(`${nom} manque.`);
    process.exit(2);
  }
}

const sql = postgres(url, { prepare: false, max: 1 });

/**
 * La décision est **pure et éprouvée ailleurs** (`lib/sis/rappel-appel.ts`,
 * `lib/__tests__/sis-rappel-appel.test.ts`). Ce script ne fait que lui porter
 * des lignes et exécuter son verdict — il ne rejuge rien.
 */
const { seancesARappeler } = await import(join(RACINE, 'lib/sis/rappel-appel.ts'));

try {
  const [config] = await sql`SELECT valeur FROM parametres WHERE cle = 'fuseau'`;
  const fuseau = config?.valeur;

  if (!fuseau) {
    console.error('Le fuseau du centre n’est pas configuré. Rien ne se calcule sans lui.');
    process.exit(2);
  }

  const maintenant = new Date();

  /**
   * **L'index partiel porte exactement cette requête** : les séances
   * commencées, sans appel, sans rappel. On borne quand même la remontée en
   * base plutôt que de rapatrier l'année pour la filtrer en mémoire.
   *
   * Le destinataire, c'est **le remplaçant s'il y en a un**, sinon celui que
   * l'affectation désigne pour cette classe et cette matière. Un remplaçant
   * qui tient la séance est celui qui a les élèves devant lui.
   */
  const lignes = await sql`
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
       AND s.rappel_appel_le IS NULL
       AND s.debut > (now() - make_interval(hours => ${FENETRE_HEURES + 1}))
       AND s.debut < now()
       AND s.type IN ('cours', 'td', 'tp')
  `;

  const { aRappeler, ecartees } = seancesARappeler(lignes, {
    fuseau,
    delaiMinutes: DELAI_MINUTES,
    fenetreHeures: FENETRE_HEURES,
    maintenant
  });

  console.log(
    `${lignes.length} séance(s) sans appel dans la fenêtre — ${aRappeler.length} à rappeler.`
  );

  for (const motif of new Set(ecartees.map((e) => e.motif))) {
    console.log(`  · ${ecartees.filter((e) => e.motif === motif).length} écartée(s) : ${motif}`);
  }

  if (aRappeler.length === 0) process.exit(0);

  if (!pourDeVrai) {
    for (const s of aRappeler) {
      console.log(`  → ${s.destinataireEmail} : ${s.classe} ${s.matiere ?? ''} ${s.debut}`);
    }
    console.log('\nRien n’a été envoyé. Relancer avec --pour-de-vrai.');
    process.exit(0);
  }

  const { expedierCourrier } = await import(join(RACINE, 'lib/sis/courrier.ts'));

  const creds = {
    serverUrl: serveur,
    authHeader: `Basic ${Buffer.from(`${adresse}:${motDePasse}`).toString('base64')}`,
    username: adresse,
    hasSessionCookie: false,
    slot: 0,
    trusted: true
  };

  let partis = 0;

  for (const s of aRappeler) {
    if (!s.destinataireEmail) {
      console.error(`  ✗ ${s.id} : le destinataire n’a pas d’adresse.`);
      continue;
    }

    const quand = s.debut.slice(11, 16);
    const quoi = [s.classe, s.matiere].filter(Boolean).join(' — ');

    try {
      await expedierCourrier(creds, {
        destinataire: s.destinataireEmail,
        sujet: `Appel non fait : ${quoi} (${quand})`,
        // Court, factuel, sans formule. Ce n'est pas une lettre, c'est un
        // rappel — et il sera lu sur l'écran verrouillé d'un téléphone.
        corps: `${quoi}\n${s.debut.slice(0, 10)} à ${quand}\n\nL’appel n’est pas saisi.\n`,
        // La notification du téléphone ouvre l'écran où l'appel se fait (0.04.3).
        lien: '/sis/absences'
      });

      /**
       * **La marque se pose après l'envoi, jamais avant.** Poser d'abord
       * ferait taire un rappel qui n'est jamais parti — et c'est le professeur
       * qui paierait la panne.
       */
      await sql`UPDATE seances SET rappel_appel_le = now() WHERE id = ${s.id}`;

      await sql`
        INSERT INTO traces (id, sujet_id, role, genre, objet, objet_id, detail)
        VALUES (gen_random_uuid()::text, ${adresse}, 'service', 'ecriture',
                'rappel_appel', ${s.id}, ${`${quoi} ${quand} → ${s.destinataireEmail}`})
      `;

      partis += 1;
      console.log(`  ✓ ${s.destinataireEmail} — ${quoi} ${quand}`);
    } catch (erreur) {
      // Un échec n'arrête pas les autres : une boîte pleine ne doit pas
      // priver de rappel tous les professeurs qui suivent.
      console.error(`  ✗ ${s.id} : ${erreur?.message ?? erreur}`);
    }
  }

  console.log(`\n${partis} rappel(s) parti(s).`);
} finally {
  await sql.end({ timeout: 5 });
}
