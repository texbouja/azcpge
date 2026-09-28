/**
 * **Renommer les calendriers par défaut** (Sadik, 29 sept.).
 *
 * Stalwart nomme le calendrier qu'il crée pour chaque compte d'après
 * `Calendar.defaultDisplayName`, suivi de l'adresse du compte : « Stalwart
 * Calendar (maths-mp@…) » — c'est ce qu'on lisait sur les calendriers
 * partagés. Le défaut est désormais « Calendrier » (posé le 29 sept.), mais
 * Stalwart y ajoute toujours l'adresse (mesuré) : le nom se pose donc ici.
 *
 * - une personne : « Calendrier — Prénom NOM » (la description du compte) ;
 * - un groupe, déduit du SIS par les fonctions qui fabriquent ces noms
 *   (`lib/lms/groupes.ts`) : `mpsi1` → « MPSI1 », `mpsi1-2026` → « MPSI1 ·
 *   2026-2027 », `mp2026` → « MP · 2026-2027 », `maths-mp` → « Maths · MP »,
 *   `profs` → « Professeurs », `direction` → « Direction ».
 *
 * Seuls les calendriers dont le nom commence par le défaut de Stalwart
 * changent : un nom donné par quelqu'un (les emplois du temps diffusés) ne
 * se touche pas. Un groupe que le SIS ne sait pas nommer est dit, pas deviné.
 *
 * **À relancer après chaque rentrée** (ou chaque vague de comptes neufs) :
 * un compte créé porte « Calendrier (son adresse) » tant que ce script n'est
 * pas passé. Comme `partager-les-calendriers.mjs`.
 *
 * Sous `sisadmin@` (l'administration applicative, qui atteint les comptes de
 * groupe) ; `SIS_DATABASE_URL` pour la base.
 *
 *   npx tsx --tsconfig tsconfig.json scripts/renommer-les-calendriers.ts              dit ce qu'il ferait
 *   npx tsx --tsconfig tsconfig.json scripts/renommer-les-calendriers.ts --appliquer  le fait
 */
import { readFileSync } from 'node:fs';
import { eq } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { classes, matieres } from '@/db/schema';
import { GROUPE_DIRECTION, GROUPE_PROFS, groupeDeNiveau, groupeDePromotion, groupeMatiereNiveau, partieLocale } from '@/lib/lms/groupes';
import { COMPTE_LMS } from '@/lib/lms/fichiers';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';

const SERVEUR = process.env.STALWART_URL ?? 'https://mail.mpstar.ma';
const SECRET = process.env.SISADMIN_SECRET ?? '/opt/secrets/comptes/sisadmin-mpstar.txt';
const DEFAUTS = ['Stalwart Calendar', 'Calendrier ('];
const APPLIQUER = process.argv.includes('--appliquer');

type Reponse = [string, Record<string, unknown>, string];

async function main() {
  const auth = 'Basic ' + Buffer.from(`sisadmin@mpstar.ma:${readFileSync(SECRET, 'utf8').trim()}`).toString('base64');
  const session = await (await fetch(`${SERVEUR}/jmap/session`, { headers: { authorization: auth } })).json();
  const gestion = session.primaryAccounts['urn:stalwart:jmap'];
  const appel = async (using: string[], calls: unknown[]): Promise<Reponse[]> =>
    (await (await fetch(session.apiUrl, { method: 'POST', headers: { authorization: auth, 'content-type': 'application/json' }, body: JSON.stringify({ using, methodCalls: calls }) })).json()).methodResponses;

  // Les noms de groupe, fabriqués comme le SIS les fabrique, pour l'année en cours.
  const base = baseSis();
  const { fuseau } = await lireLaConfiguration(base);
  const annee = anneeScolaire(jourDuCentre(new Date(), fuseau));
  const lesClasses = await base.select().from(classes).where(eq(classes.annee, annee));
  const lesMatieres = await base.select({ nomCourt: matieres.nomCourt }).from(matieres);
  const nomDuGroupe = new Map<string, string>([
    [GROUPE_PROFS, 'Professeurs'],
    [GROUPE_DIRECTION, 'Direction'],
    [COMPTE_LMS, 'LMS']
  ]);
  const niveaux = [...new Set(lesClasses.map((c) => c.niveau))];
  for (const c of lesClasses) {
    if (!c.adresseGroupe) continue;
    nomDuGroupe.set(partieLocale(c.adresseGroupe), c.nom);
    nomDuGroupe.set(groupeDePromotion(c.adresseGroupe, annee), `${c.nom} · ${annee}`);
  }
  for (const n of niveaux) {
    nomDuGroupe.set(groupeDeNiveau(n, annee), `${n} · ${annee}`);
    for (const m of lesMatieres) nomDuGroupe.set(groupeMatiereNiveau(m.nomCourt, n), `${m.nomCourt} · ${n}`);
  }

  const [q, g] = await appel(['urn:ietf:params:jmap:core', 'urn:stalwart:jmap'], [
    ['x:Account/query', { accountId: gestion, limit: 2000 }, 'q'],
    ['x:Account/get', { accountId: gestion, '#ids': { resultOf: 'q', name: 'x:Account/query', path: '/ids' }, properties: ['@type', 'name', 'description'] }, 'g']
  ]);
  void q;
  const comptes = (g[1].list as Array<{ id: string; '@type': string; name: string; description?: string | null }>) ?? [];

  const CAL = ['urn:ietf:params:jmap:core', 'urn:ietf:params:jmap:calendars'];
  const aRenommer: Array<{ compte: string; calendrier: string; avant: string; apres: string }> = [];
  const inconnus: string[] = [];
  for (let i = 0; i < comptes.length; i += 15) {
    const lot = comptes.slice(i, i + 15);
    const r = await appel(CAL, lot.map((a, j) => ['Calendar/get', { accountId: a.id, properties: ['name'] }, `c${j}`]));
    r.forEach((x, j) => {
      const a = lot[j];
      if (x[0] === 'error') return;
      for (const cal of (x[1].list as Array<{ id: string; name: string }>) ?? []) {
        if (!DEFAUTS.some((d) => cal.name.startsWith(d))) continue;
        let apres: string | undefined;
        if (a['@type'] === 'Group') {
          apres = nomDuGroupe.get(a.name);
          if (!apres) { inconnus.push(a.name); continue; }
        } else {
          apres = a.description ? `Calendrier — ${a.description}` : 'Calendrier';
        }
        aRenommer.push({ compte: a.id, calendrier: cal.id, avant: cal.name, apres });
      }
    });
  }

  console.log(`${comptes.length} comptes · ${aRenommer.length} calendriers à renommer · groupes sans nom connu : ${inconnus.join(', ') || 'aucun'}`);
  for (const x of aRenommer.slice(0, 12)) console.log(`  ${x.avant}  →  ${x.apres}`);
  if (aRenommer.length > 12) console.log(`  … et ${aRenommer.length - 12} autres`);
  if (!APPLIQUER) {
    console.log('\nRien n’a été écrit. Relancer avec --appliquer.');
    process.exit(0);
  }

  let faits = 0;
  const refus: string[] = [];
  for (let i = 0; i < aRenommer.length; i += 15) {
    const lot = aRenommer.slice(i, i + 15);
    const r = await appel(CAL, lot.map((x, j) => ['Calendar/set', { accountId: x.compte, update: { [x.calendrier]: { name: x.apres } } }, `s${j}`]));
    r.forEach((x, j) => {
      if (x[0] !== 'error' && (x[1].updated as Record<string, unknown> | undefined)?.[lot[j].calendrier] !== undefined) faits++;
      else refus.push(`${lot[j].avant} : ${JSON.stringify(x[1]).slice(0, 120)}`);
    });
  }
  console.log(`\n${faits} renommés · ${refus.length} refusés`);
  for (const r of refus.slice(0, 10)) console.log('  ', r);
  process.exit(refus.length ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
