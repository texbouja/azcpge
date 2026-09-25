/**
 * **Sortir l'administration applicative du compte `lms` (chantier 0.21, lot 2).**
 *
 * Étape de bascule nommée : elle se lance **après** le déploiement du lot 3,
 * qui fait passer le retrait des publications à la direction — l'admin, une
 * fois sorti, n'y aura plus aucun droit (plan 0.21, §§ 3 et 4). Sauvegarde de
 * Stalwart d'abord.
 *
 * Dans l'ordre :
 *
 * 1. tant qu'il est membre, qui l'exécute se donne un partage visible, tous
 *    droits, sur les trois racines — `professeurs/`, `communs/`, `entrees/` :
 *    c'est ce qui lui permettra de poser les dossiers et les portes à venir,
 *    au seul nom de leur titulaire ;
 * 2. le quota du compte (`--quota=40G`), qui borne ce que l'écriture à
 *    l'aveugle peut coûter en disque (journal 0.21, 25 sept.) ;
 * 3. il sort du compte : ses appartenances perdent `lms` ;
 * 4. il vérifie qu'il atteint encore les racines, et plus aucun dossier de
 *    professeur.
 *
 * Relancée après coup, elle ne refait que ce qui manque.
 *
 *   npx tsx scripts/sortir-du-compte-lms.ts --quota=40G               dit ce qu'il ferait
 *   npx tsx scripts/sortir-du-compte-lms.ts --quota=40G --appliquer   le fait
 *
 * Environnement : `SIS_DATABASE_URL`, et `STALWART_URL`, `STALWART_USER`,
 * `STALWART_PASSWORD` — ceux de l'administration applicative. Aucun compte de
 * service.
 */
import { like } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { lmsDossiers } from '@/db/schema';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';
import { serverStalwartJmap } from '@/lib/stalwart/jmap-server';
import { lireLAnnuaire } from '@/lib/lms/annuaire';
import { trouverLeCompteLms } from '@/lib/lms/arborescence';
import { TOUT, lireNoeuds, modifier } from '@/lib/lms/fichiers';
import { dossierRacine, principaux } from '@/lib/lms/publications';

const DOMAINE = 'mpstar.ma';
const RACINES = ['professeurs', 'communs', 'entrees'];

const appliquer = process.argv.includes('--appliquer');
const quotaVoulu = process.argv.find((a) => a.startsWith('--quota='))?.slice('--quota='.length);
const { STALWART_URL, STALWART_USER, STALWART_PASSWORD } = process.env;

if (!process.env.SIS_DATABASE_URL || !STALWART_URL || !STALWART_USER || !STALWART_PASSWORD) {
  console.error('Il manque SIS_DATABASE_URL, STALWART_URL, STALWART_USER ou STALWART_PASSWORD.');
  process.exit(1);
}

/** `40G`, `500M` → octets. */
function octets(texte: string | undefined): number | null {
  const m = /^(\d+)([MG])$/i.exec(texte ?? '');
  if (!m) return null;
  return Number(m[1]) * (m[2].toUpperCase() === 'G' ? 1024 ** 3 : 1024 ** 2);
}

const quota = octets(quotaVoulu);
if (!quota) {
  console.error('Le quota se donne en Mo ou en Go : --quota=40G. Sa taille est une décision (plan 0.21, § 9).');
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

type Reponses = Array<[string, { notUpdated?: Record<string, { description?: string }> }, string]>;

async function ecrireCompte(accountId: string, id: string, champs: Record<string, unknown>) {
  const reponses = (await serverStalwartJmap(creds, [
    ['x:Account/set', { accountId, update: { [id]: champs } }, 'u']
  ])) as Reponses;
  const refus = Object.values(reponses[0][1].notUpdated ?? {})[0];
  if (refus) throw new Error(refus.description ?? 'Stalwart a refusé l’écriture.');
}

async function main() {
  const base = baseSis();
  const moi = STALWART_USER!.toLowerCase();
  const lmsId = await trouverLeCompteLms(creds, DOMAINE);
  if (!lmsId) throw new Error('Le compte lms manque à l’annuaire.');

  const annuaire = await lireLAnnuaire(creds, DOMAINE);
  const compte = annuaire.comptes.find((c) => c['@type'] === 'User' && `${String(c.name).toLowerCase()}@${DOMAINE}` === moi);
  if (!compte) throw new Error(`${moi} manque à l’annuaire.`);
  const membre = !!compte.memberGroupIds?.[lmsId];

  const racines = new Map<string, string>();
  for (const nom of RACINES) {
    const id = await dossierRacine(base, `racine:${nom}`);
    if (!id) throw new Error(`La racine ${nom}/ n’est pas posée : lancer d’abord le geste « dossiers » ou poser-les-groupes-lms.`);
    racines.set(nom, id);
  }

  console.log(`${moi} ${membre ? 'est membre' : 'n’est plus membre'} du compte lms (${lmsId}).`);
  console.log(`1. partage visible, tous droits, sur ${RACINES.map((r) => `${r}/`).join(', ')}${membre ? '' : ' — déjà fait, ou impossible hors du compte'}`);
  console.log(`2. quota du compte : ${quotaVoulu} (${quota} octets)`);
  console.log(`3. ${moi} sort du compte${membre ? '' : ' — déjà fait'}`);

  if (!appliquer) {
    console.log('\nRien n’est écrit. Relancer avec --appliquer, après le déploiement du lot 3 et une sauvegarde de Stalwart.');
    return;
  }

  if (membre) {
    const ids = await principaux(creds, [moi]);
    const principal = ids.get(moi);
    if (!principal) throw new Error(`L’annuaire ne nomme pas ${moi}.`);
    await modifier(
      creds,
      lmsId,
      Object.fromEntries([...racines.values()].map((id) => [id, { shareWith: { [principal]: TOUT } }]))
    );
    console.log('1. fait');
  }

  await ecrireCompte(annuaire.accountId, lmsId, { quotas: { maxDiskQuota: quota } });
  console.log('2. fait');

  if (membre) {
    const garder = Object.fromEntries(Object.keys(compte.memberGroupIds ?? {}).filter((g) => g !== lmsId).map((g) => [g, true]));
    await ecrireCompte(annuaire.accountId, compte.id, { memberGroupIds: garder });
    console.log('3. fait');
  }

  // 4. Ce qu'il atteint désormais : les racines, et plus aucun dossier de professeur.
  const professeurs = await base.select({ noeud: lmsDossiers.noeud }).from(lmsDossiers).where(like(lmsDossiers.cle, 'professeur:%'));
  const vus = await lireNoeuds(creds, lmsId, [...racines.values(), ...professeurs.map((p) => p.noeud)]);
  const racinesVues = vus.filter((n) => [...racines.values()].includes(n.id)).length;
  const dossiersVus = vus.length - racinesVues;
  console.log(`4. racines atteintes : ${racinesVues} / ${racines.size} ; dossiers de professeurs lisibles : ${dossiersVus} / ${professeurs.length}`);
  if (racinesVues !== racines.size || dossiersVus !== 0) {
    console.error('La vérification ne tient pas : ne pas poursuivre, lire le journal 0.21.');
    process.exit(2);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
