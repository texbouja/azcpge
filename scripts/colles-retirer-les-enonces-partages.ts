/**
 * **Retirer aux élèves les fichiers de colle partagés** (chantier 0.22.13).
 *
 * Jusqu'au 4 nov. 2026, la publication d'une colle partageait à chaque élève,
 * en lecture, les fichiers déposés que sa planche incluait — le fichier
 * entier, quand sa planche n'en citait qu'une page. L'élève lit désormais
 * son énoncé par le socle, tel qu'il l'a reçu : ces partages ne servent plus
 * et en montrent trop.
 *
 * Un fichier déposé garde le partage de son dossier (la direction, 0.20.8) ;
 * tout destinataire qui n'est pas celui du dossier en est retiré.
 *
 *   npx tsx scripts/colles-retirer-les-enonces-partages.ts               # relevé
 *   npx tsx scripts/colles-retirer-les-enonces-partages.ts --appliquer   # retrait
 *
 * `--appliquer` écrit d'abord l'état d'avant (`--avant <fichier>`, par
 * défaut `colles-partages-avant.json` dans le dossier courant), de quoi le
 * reposer. À lancer **après** la bascule du code qui ne s'en sert plus.
 *
 * Environnement : celui du socle — base SIS, identité, `TACHES_COMPTE`.
 */
import { writeFileSync } from 'node:fs';
import { baseSis } from '@/db/client';
import { collesDepots } from '@/db/schema';
import { compteLms, lirePartages, modifier, tousLesNoeuds, type Droits } from '@/lib/lms/fichiers';
import { droitsDesTaches } from '@/lib/mur/droits-des-taches';

const appliquer = process.argv.includes('--appliquer');
const iAvant = process.argv.indexOf('--avant');
const avant = iAvant > 0 ? process.argv[iAvant + 1] : 'colles-partages-avant.json';

async function main() {
  const creds = await droitsDesTaches('scripts:colles-partages');
  if (!creds) throw new Error('compte des tâches indisponible');
  const lmsId = await compteLms(creds, creds.username.split('@')[1] ?? '');
  if (!lmsId) throw new Error('compte lms introuvable');

  const depots = await baseSis().select({ noeud: collesDepots.noeud }).from(collesDepots);
  const noeuds = new Map((await tousLesNoeuds(creds, lmsId)).map((n) => [n.id, n]));
  const fichiers = [...new Set(depots.map((d) => d.noeud))].filter((id) => noeuds.has(id));
  const parents = [...new Set(fichiers.map((id) => noeuds.get(id)!.parentId).filter((p): p is string => !!p))];

  const lire = async (ids: string[]) => {
    const tous = new Map<string, Record<string, Droits>>();
    for (let i = 0; i < ids.length; i += 200) for (const [k, v] of await lirePartages(creds, lmsId, ids.slice(i, i + 200))) tous.set(k, v);
    return tous;
  };
  const [partages, duDossier] = await Promise.all([lire(fichiers), lire(parents)]);

  const update: Record<string, { shareWith: Record<string, Droits> }> = {};
  const etatAvant: Record<string, Record<string, Droits>> = {};
  let retires = 0;
  for (const id of fichiers) {
    const sw = partages.get(id) ?? {};
    const gardes = duDossier.get(noeuds.get(id)!.parentId ?? '') ?? {};
    const reste = Object.fromEntries(Object.entries(sw).filter(([p]) => p in gardes));
    const n = Object.keys(sw).length - Object.keys(reste).length;
    if (!n) continue;
    retires += n;
    etatAvant[id] = sw;
    update[id] = { shareWith: reste };
  }

  console.log(`${depots.length} dépôts, ${fichiers.length} fichiers lus ; ${Object.keys(update).length} fichiers partagés à des élèves, ${retires} partages à retirer.`);
  if (!appliquer || !Object.keys(update).length) return;

  writeFileSync(avant, JSON.stringify(etatAvant, null, 1));
  console.log(`état d'avant : ${avant}`);
  const ids = Object.keys(update);
  for (let i = 0; i < ids.length; i += 100) await modifier(creds, lmsId, Object.fromEntries(ids.slice(i, i + 100).map((k) => [k, update[k]])));

  const apres = await lire(ids);
  const encore = ids.filter((id) => Object.keys(apres.get(id) ?? {}).length !== Object.keys(update[id].shareWith).length);
  console.log(encore.length ? `${encore.length} fichiers n'ont pas pris le retrait` : 'retrait vérifié.');
  process.exit(encore.length ? 1 : 0);
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
