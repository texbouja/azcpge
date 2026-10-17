import { lireNoeuds, tousLesNoeuds } from '@/lib/lms/fichiers';
import { trouverLeCompteLms } from '@/lib/lms/arborescence';
import { downloadFileBlob } from '@/lib/wopi/files';
import type { ContexteDeTache } from '@/lib/taches/contexte';

const TEXTE = /\.(md|tex|txt|bib|sty|cls|csv|json|ya?ml)$/i;

/**
 * **Lire dans Files** (chantier 0.63, lot 2) — un fichier du compte `lms`,
 * au nom du compte des tâches, rendu au journal : son nom, son type, sa
 * taille ; son texte, s'il en est un. Un dossier : ses enfants. **En lecture
 * seule**, toujours : `pour-de-vrai` n'y change rien.
 *
 * Le contenu de la plateforme vit dans Files (0.62) : c'est par là qu'on le
 * relit avant d'y toucher.
 *
 *   scripts/tache-du-socle.sh lire-dans-files '' 'noeud=gj,gk'
 *   scripts/tache-du-socle.sh lire-dans-files '' 'noeud=gj&brut=1'   un PDF, en base64
 */
export async function lireDansFiles(ctx: ContexteDeTache): Promise<number> {
  const ids = (ctx.parametres?.get('noeud') ?? '').split(',').map((x) => x.trim()).filter((x) => /^[A-Za-z0-9_-]{1,64}$/.test(x));
  if (!ids.length) throw new Error('noeud=<id>[,<id>…] manque.');
  const lms = await trouverLeCompteLms(ctx.creds, ctx.creds.username.split('@')[1] ?? '');
  if (!lms) throw new Error('Le compte lms est introuvable.');
  const noeuds = await lireNoeuds(ctx.creds, lms, ids);
  let tous: Awaited<ReturnType<typeof tousLesNoeuds>> | null = null;
  for (const id of ids) {
    const n = noeuds.find((x) => x.id === id);
    if (!n) {
      ctx.journal(`! ${id} : introuvable`);
      continue;
    }
    ctx.journal(`# ${n.id} ${n.name} — ${n.type ?? (n.blobId ? '?' : 'dossier')}, ${n.size ?? 0} o, parent ${n.parentId ?? '—'}`);
    if (!n.blobId) {
      tous ??= await tousLesNoeuds(ctx.creds, lms);
      for (const e of tous.filter((x) => x.parentId === n.id)) ctx.journal(`  ${e.id} ${e.name}${e.blobId ? '' : '/'}`);
      continue;
    }
    const brut = ctx.parametres?.get('brut') === '1';
    if (!brut && !TEXTE.test(n.name) && !(n.type ?? '').startsWith('text/')) continue;
    const r = await downloadFileBlob(ctx.creds, lms, n.blobId, n.name, n.type ?? 'text/plain');
    if (!r.ok) {
      ctx.journal(`! ${id} : illisible (${r.status})`);
      continue;
    }
    // `brut=1` : les octets, en base64, pour un PDF ou une image qu'on lit ailleurs.
    if (brut) ctx.journal(`= ${Buffer.from(await r.arrayBuffer()).toString('base64')}`);
    else for (const l of (await r.text()).split('\n')) ctx.journal(`| ${l}`);
  }
  return 0;
}
