import { CLE_RACINE as RACINE_DES_SUJETS, NOM_DE_LA_RACINE as NOM_DES_SUJETS } from '@/lib/lms/sujets';
import { CLE_RACINE as RACINE_DES_TEMOIGNAGES } from '@/lib/lms/temoignages';
import { CLE_RACINE as RACINE_DES_PROGRAMMES } from '@/lib/taches/programmes-dans-fichiers';
import { DOSSIER_MAROC } from '@/lib/lms/programmes-marocains';
import { creer, dossierEnfant, modifier, nomPourLeDrive, tousLesNoeuds } from '@/lib/lms/fichiers';
import { dossierRacine } from '@/lib/lms/publications';
import { trouverLeCompteLms } from '@/lib/lms/arborescence';
import { baseSis } from '@/db/client';
import { downloadFileBlob, updateFileNodeBlob, uploadFileBlob } from '@/lib/wopi/files';
import type { ContexteDeTache } from '@/lib/taches/contexte';

/** Les racines où la tâche écrit : les sujets de concours (0.64), les témoignages (0.39, 0.62), les programmes (0.38.1). */
const RACINES: Record<string, { cle: string; nom: string }> = {
  sujets: { cle: RACINE_DES_SUJETS, nom: NOM_DES_SUJETS },
  temoignages: { cle: RACINE_DES_TEMOIGNAGES, nom: 'Témoignages' },
  // Les programmes marocains (0.38.1), sous `Programmes/Maroc/`.
  programmes: { cle: RACINE_DES_PROGRAMMES, nom: 'Programmes' },
};
const racineDe = (ctx: ContexteDeTache) => {
  const r = RACINES[ctx.parametres?.get('racine') ?? 'sujets'];
  if (!r) throw new Error(`racine=${ctx.parametres?.get('racine')} : sujets, temoignages ou programmes.`);
  return r;
};

const TYPES: Record<string, string> = { md: 'text/markdown', pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml' };

/** Un chemin sous la racine : des noms, sans `.` ni `..`, une extension connue au bout. Pur. */
export function lireLeChemin(chemin: string): { dossiers: string[]; nom: string; type: string } | null {
  const parts = chemin.split('/').map((x) => x.trim()).filter(Boolean);
  if (parts.length < 2 || parts.some((x) => x === '.' || x === '..' || x.length > 200)) return null;
  const nom = parts.pop()!;
  const type = TYPES[/\.([A-Za-z0-9]+)$/.exec(nom)?.[1]?.toLowerCase() ?? ''];
  return type ? { dossiers: parts, nom, type } : null;
}

/**
 * **Poser un fichier sous une racine du Mur** (chantier 0.64, lot 5) — ce
 * que sisadmin@ publie, de la machine : le corps de la requête, au chemin
 * dit (`chemin=Mathématiques/X-ENS 2026 — Math A/Sujet.md`), sous
 * `Sujets de concours/` ou, avec `racine=temoignages`, sous `Témoignages/`
 * — et nulle part ailleurs. Les dossiers manquants se
 * créent ; un fichier présent se remplace, identique il reste. Avec
 * `renommer=<nom>`, sans corps : le fichier change de nom dans son dossier,
 * pas de type. Sans `pour-de-vrai`, elle dit ce qu'elle ferait.
 */
export async function poserDansFiles(ctx: ContexteDeTache): Promise<number> {
  const lu = lireLeChemin(ctx.parametres?.get('chemin') ?? '');
  if (!lu) throw new Error('chemin=<matière>/<sujet>/<fichier.md|pdf> manque, ou ne se lit pas.');
  // Sous *Programmes*, la tâche n'écrit que les programmes marocains : les français sont la copie du dépôt.
  if (ctx.parametres?.get('racine') === 'programmes' && lu.dossiers[0] !== DOSSIER_MAROC) throw new Error(`racine=programmes : le chemin commence par ${DOSSIER_MAROC}/.`);
  const nouveau = ctx.parametres?.get('renommer');
  if (nouveau) return renommer(ctx, lu, nouveau);
  const corps = ctx.corps;
  if (!corps || !corps.byteLength) throw new Error('Le fichier manque : le corps de la requête est vide.');
  const lmsId = await trouverLeCompteLms(ctx.creds, ctx.creds.username.split('@')[1] ?? '');
  if (!lmsId) throw new Error('Le compte lms est introuvable.');
  const { cle, nom: nomDeLaRacine } = racineDe(ctx);
  const racine = await dossierRacine(baseSis(), cle);
  if (!racine) throw new Error(`${nomDeLaRacine}/ n'existe pas.`);

  const noeuds = await tousLesNoeuds(ctx.creds, lmsId);
  const chemin = `${nomDeLaRacine}/${[...lu.dossiers, lu.nom].join('/')}`;
  return (await poserUnFichier({ creds: ctx.creds, lmsId, racine, noeuds, ...lu, corps, pourDeVrai: ctx.pourDeVrai, dossierACreer: (d) => ctx.journal(`+ ${d}/`), journal: (signe) => ctx.journal(`${signe} ${chemin}${signe === '=' ? '' : ` (${corps.byteLength} o)`}`) }))
    ? 1
    : 0;
}

/**
 * **Un fichier posé sous une racine** du compte `lms` — la tâche ci-dessus,
 * et la publication d'un sujet proposé (0.64.1). Les dossiers manquants se
 * créent ; un fichier présent se remplace, identique il reste. Rend vrai
 * s'il y avait à écrire. `noeuds` est l'arbre lu, que les dossiers créés
 * complètent.
 */
export async function poserUnFichier(q: {
  creds: ContexteDeTache['creds'];
  lmsId: string;
  racine: string;
  noeuds: Awaited<ReturnType<typeof tousLesNoeuds>>;
  dossiers: string[];
  nom: string;
  type: string;
  corps: ArrayBuffer;
  pourDeVrai: boolean;
  journal?: (signe: '+' | '~' | '=') => void;
  /** À blanc : un dossier qui serait créé. */
  dossierACreer?: (nom: string) => void;
}): Promise<boolean> {
  let parent: string | null = q.racine;
  for (const d of q.dossiers) {
    const present = q.noeuds.find((n) => n.parentId === parent && n.name === nomPourLeDrive(d) && !n.blobId);
    if (present) parent = present.id;
    else if (q.pourDeVrai) parent = await dossierEnfant(q.creds, q.lmsId, q.noeuds, parent!, d);
    else {
      q.dossierACreer?.(d);
      parent = null;
      break;
    }
  }
  const present = parent ? q.noeuds.find((n) => n.parentId === parent && n.name === nomPourLeDrive(q.nom) && n.blobId) : undefined;
  if (present?.blobId) {
    const r = await downloadFileBlob(q.creds, q.lmsId, present.blobId, present.name, q.type);
    if (r.ok && Buffer.from(await r.arrayBuffer()).equals(Buffer.from(q.corps))) {
      q.journal?.('=');
      return false;
    }
  }
  q.journal?.(present ? '~' : '+');
  if (!q.pourDeVrai || !parent) return true;
  const blob = await uploadFileBlob(q.creds, q.lmsId, q.corps, q.type);
  if (present) await updateFileNodeBlob(q.creds, q.lmsId, present.id, blob.blobId);
  else await creer(q.creds, q.lmsId, [{ name: nomPourLeDrive(q.nom), parentId: parent, blobId: blob.blobId, type: q.type }]);
  return true;
}

/** `renommer=<nom>` : le fichier du chemin, sous un autre nom du même type, dans le même dossier. */
async function renommer(ctx: ContexteDeTache, lu: NonNullable<ReturnType<typeof lireLeChemin>>, nouveau: string): Promise<number> {
  const cible = lireLeChemin([...lu.dossiers, nouveau].join('/'));
  if (!cible || cible.type !== lu.type || nouveau.includes('/')) throw new Error(`renommer=${nouveau} : un nom du même type, sans dossier.`);
  const lmsId = await trouverLeCompteLms(ctx.creds, ctx.creds.username.split('@')[1] ?? '');
  const { cle, nom: nomDeLaRacine } = racineDe(ctx);
  const racine = await dossierRacine(baseSis(), cle);
  if (!lmsId || !racine) throw new Error(`${nomDeLaRacine}/ est introuvable.`);
  const noeuds = await tousLesNoeuds(ctx.creds, lmsId);
  let parent: string | null = racine;
  for (const d of lu.dossiers) parent = noeuds.find((n) => n.parentId === parent && n.name === nomPourLeDrive(d) && !n.blobId)?.id ?? null;
  const chemin = `${nomDeLaRacine}/${[...lu.dossiers, lu.nom].join('/')}`;
  const present = parent ? noeuds.find((n) => n.parentId === parent && n.name === nomPourLeDrive(lu.nom) && n.blobId) : undefined;
  if (!present) {
    ctx.journal(`! ${chemin} : introuvable`);
    return 0;
  }
  if (noeuds.some((n) => n.parentId === parent && n.name === nomPourLeDrive(nouveau))) throw new Error(`${nouveau} existe déjà dans ce dossier.`);
  ctx.journal(`~ ${chemin} → ${nouveau}`);
  if (ctx.pourDeVrai) await modifier(ctx.creds, lmsId, { [present.id]: { name: nouveau } });
  return 1;
}
