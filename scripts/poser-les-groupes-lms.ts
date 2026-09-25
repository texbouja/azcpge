/**
 * **Poser les groupes du LMS pour l'année (chantier 0.20, lot 2).**
 *
 * Après ce passage, l'annuaire porte ce que le plan 0.20 § 8 décrit, repris
 * par le plan 0.21 § 3 :
 *
 * - le compte de ressource `lms`, dont personne n'est membre ;
 * - les promotions, les niveaux, les matières-niveaux, `profs` et `direction`,
 *   tirés des données ;
 * - la porte d'entrée de chaque promotion de l'année et de la direction dans
 *   `lms`, posée **avant** les appartenances : c'est leur réécriture qui fait
 *   entrer le compte dans les droits de chacun ;
 * - chaque personne qui a un compte, rattachée à ceux qu'elle doit.
 *
 * Toutes les appartenances sont réécrites, même inchangées : c'est ce qui
 * fait entrer par sa porte un compte qui existait déjà.
 *
 * Les règles sont celles du socle (`lib/lms/groupes.ts`), importées et non
 * recopiées : la poussée depuis l'écran et ce script ne doivent jamais
 * diverger. Les groupes que le SIS ne tient pas ne sont jamais retirés.
 *
 *   npx tsx scripts/poser-les-groupes-lms.ts               dit ce qu'il ferait
 *   npx tsx scripts/poser-les-groupes-lms.ts --appliquer   pose
 *
 * Environnement : `SIS_DATABASE_URL`, et `STALWART_URL`, `STALWART_USER`,
 * `STALWART_PASSWORD` — ceux de qui exécute. Aucun compte de service.
 */
import { baseSis } from '@/db/client';
import { personnes } from '@/db/schema';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';
import { serverStalwartJmap } from '@/lib/stalwart/jmap-server';
import { lireFonctions } from '@/lib/sis/fonctions';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { lireLAnnuaire, resoudreLesGroupes } from '@/lib/lms/annuaire';
import { groupesVoulusPour, lireLesGroupesTenus } from '@/lib/lms/groupes-en-base';
import { poserLesPortes, trouverLeCompteLms } from '@/lib/lms/arborescence';
import type { GroupesVoulus } from '@/lib/lms/groupes';

const COMPTE_DE_RESSOURCE = 'lms';
const DOMAINE = 'mpstar.ma';

const appliquer = process.argv.includes('--appliquer');
const { STALWART_URL, STALWART_USER, STALWART_PASSWORD } = process.env;

if (!process.env.SIS_DATABASE_URL || !STALWART_URL || !STALWART_USER || !STALWART_PASSWORD) {
  console.error('Il manque SIS_DATABASE_URL, STALWART_URL, STALWART_USER ou STALWART_PASSWORD.');
  process.exit(1);
}

const creds: StalwartCredentials = {
  serverUrl: STALWART_URL.replace(/\/+$/, ''),
  authHeader: 'Basic ' + Buffer.from(`${STALWART_USER}:${STALWART_PASSWORD}`).toString('base64'),
  username: STALWART_USER,
  hasSessionCookie: false,
  slot: 0,
  trusted: true
};

type Reponses = Array<[string, { created?: Record<string, { id: string }>; notCreated?: unknown; notUpdated?: unknown }, string]>;

async function creerDesGroupes(accountId: string, domainId: string, noms: string[]) {
  if (noms.length === 0) return;
  const reponses = (await serverStalwartJmap(creds, [
    [
      'x:Account/set',
      {
        accountId,
        create: Object.fromEntries(
          noms.map((name, i) => [`g${i}`, { '@type': 'Group', name, domainId, roles: { '@type': 'Custom', roleIds: {} } }])
        )
      },
      'c'
    ]
  ])) as Reponses;
  const ecrit = reponses[0][1];
  if (ecrit.notCreated && Object.keys(ecrit.notCreated).length > 0) {
    throw new Error(`Création refusée : ${JSON.stringify(ecrit.notCreated)}`);
  }
}

async function main() {
  const base = baseSis();
  const configuration = await lireLaConfiguration(base);
  const annee = anneeScolaire(jourDuCentre(new Date(), configuration.fuseau));
  const [fonctions, tenus, lesPersonnes] = await Promise.all([
    lireFonctions(),
    lireLesGroupesTenus(base),
    base.select({ id: personnes.id, email: personnes.email }).from(personnes)
  ]);

  let annuaire = await lireLAnnuaire(creds, DOMAINE);
  if (!annuaire.domainId) throw new Error(`Le domaine ${DOMAINE} manque à l'annuaire.`);

  const utilisateurs = new Map(
    annuaire.comptes.filter((c) => c['@type'] === 'User').map((c) => [String(c.name).toLowerCase(), c])
  );
  const groupesExistants = new Set(
    annuaire.comptes.filter((c) => c['@type'] === 'Group').map((c) => String(c.name).toLowerCase())
  );

  // Ce que chaque personne doit porter — seules celles qui ont un compte.
  const voulusParCompte: Array<{ email: string; id: string; voulus: GroupesVoulus }> = [];
  for (const p of lesPersonnes) {
    const local = p.email.split('@')[0].toLowerCase();
    const compte = utilisateurs.get(local);
    if (!compte) continue;
    const voulus = await groupesVoulusPour(base, p.id, fonctions.get(local) ?? null, annee);
    voulusParCompte.push({ email: p.email, id: compte.id, voulus });
  }

  const aCreer = [
    ...new Set([COMPTE_DE_RESSOURCE, ...voulusParCompte.flatMap((v) => v.voulus.lms)])
  ].filter((nom) => !groupesExistants.has(nom)).sort();

  console.log(`Année ${annee} — ${voulusParCompte.length} comptes de personnes.`);
  console.log(`Groupes à créer (${aCreer.length}) : ${aCreer.join(', ') || 'aucun'}`);

  if (!appliquer) {
    const parGroupe = new Map<string, number>();
    for (const v of voulusParCompte) for (const g of v.voulus.lms) parGroupe.set(g, (parGroupe.get(g) ?? 0) + 1);
    for (const [g, n] of [...parGroupe].sort()) console.log(`  ${g.padEnd(20)} ${n}`);
    console.log('\nRien n’est écrit. Relancer avec --appliquer.');
    return;
  }

  await creerDesGroupes(annuaire.accountId, annuaire.domainId, aCreer);

  // Les portes avant les appartenances (plan 0.21, § 3).
  const lmsId = await trouverLeCompteLms(creds, DOMAINE);
  if (!lmsId) throw new Error('Le compte lms manque à l’annuaire.');
  const portes = await poserLesPortes(creds, base, lmsId, DOMAINE, annee);
  console.log(`Portes posées : ${portes.crees.join(', ') || 'aucune nouvelle'}`);
  if (portes.inconnues.length) console.log(`  sans principal : ${portes.inconnues.join(', ')}`);

  annuaire = await lireLAnnuaire(creds, DOMAINE);
  const domainId = annuaire.domainId as string;

  // Les appartenances, par lots : une seule écriture pour vingt comptes.
  const miseAJour: Record<string, { memberGroupIds: Record<string, boolean> }> = {};
  const reserves = new Map<string, string[]>();
  const actuelles = new Map(annuaire.comptes.map((c) => [c.id, Object.keys(c.memberGroupIds ?? {})]));

  for (const v of voulusParCompte) {
    const r = await resoudreLesGroupes(creds, annuaire.accountId, domainId, annuaire.comptes, actuelles.get(v.id) ?? [], v.voulus, tenus);
    if (r.reserves.length) reserves.set(v.email, r.reserves);
    miseAJour[v.id] = { memberGroupIds: r.memberGroupIds };
  }

  const ids = Object.keys(miseAJour);
  let refus = 0;
  for (let i = 0; i < ids.length; i += 20) {
    const lot = Object.fromEntries(ids.slice(i, i + 20).map((id) => [id, miseAJour[id]]));
    const reponses = (await serverStalwartJmap(creds, [
      ['x:Account/set', { accountId: annuaire.accountId, update: lot }, 'u']
    ])) as Reponses;
    const nonFaits = reponses[0][1].notUpdated as Record<string, unknown> | undefined;
    if (nonFaits && Object.keys(nonFaits).length) {
      refus += Object.keys(nonFaits).length;
      console.error('Refusés :', JSON.stringify(nonFaits));
    }
  }

  console.log(`Appartenances écrites : ${ids.length - refus} / ${ids.length}.`);
  for (const [email, r] of reserves) console.log(`  réserve ${email} : ${r.join(', ')}`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
