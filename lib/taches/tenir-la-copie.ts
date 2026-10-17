import { eq } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { lmsDossiers } from '@/db/schema';
import { creer, nomPourLeDrive, type Noeud } from '@/lib/lms/fichiers';
import { empreinte, geste } from '@/lib/lms/copie';
import { downloadFileBlob, updateFileNodeBlob, uploadFileBlob } from '@/lib/wopi/files';
import type { ContexteDeTache } from '@/lib/taches/contexte';

const octets = (texte: string) => new TextEncoder().encode(texte).buffer as ArrayBuffer;

/** Ce que le journal dit d'une correction : quand, et la première ligne qui diffère du dépôt. Pur. */
export function trace(n: Pick<Noeud, 'modified'> | undefined, files: string | null, depot: string): string {
  const a = (files ?? '').split('\n');
  const b = depot.split('\n');
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  const quand = n?.modified ? ` le ${n.modified}` : '';
  return `${quand} (ligne ${i + 1}${i >= a.length || i >= b.length ? ', longueur' : ''})`;
}

export interface FichierDeLaCopie {
  /** Sa clé dans `lms_dossiers` : `programme:<id>`, `temoignage:<année>/<id>`. */
  cle: string;
  /** Ce que le journal en dit : `Témoignages/2025/Maths X — 04.md`. */
  chemin: string;
  /** Son nom dans Files. */
  nom: string;
  /** Le texte du dépôt. */
  texte: string;
  /** Le dossier où le poser, créé au besoin ; nul à blanc. */
  parent: () => Promise<string | null>;
}

/**
 * **Un fichier de la copie, tenu** (chantier 0.61) : posé s'il manque,
 * remplacé si personne n'y a touché et que le dépôt a changé, gardé s'il a
 * été corrigé sur la plateforme. Rend 1 s'il a changé quelque chose.
 */
export async function tenirLeFichier(
  ctx: ContexteDeTache,
  base: ReturnType<typeof baseSis>,
  lmsId: string,
  noeuds: Noeud[],
  f: FichierDeLaCopie
): Promise<number> {
  const [ligne] = await base.select({ noeud: lmsDossiers.noeud, empreinte: lmsDossiers.empreinte }).from(lmsDossiers).where(eq(lmsDossiers.cle, f.cle)).limit(1);
  const present = ligne ? noeuds.find((n) => n.id === ligne.noeud) : undefined;
  const lu = present
    ? present.blobId
      ? await downloadFileBlob(ctx.creds, lmsId, present.blobId, present.name, 'text/markdown').then((r) => (r.ok ? r.text() : null))
      : ''
    : null;
  if (present && lu === null) {
    ctx.journal(`! ${f.chemin} : illisible`);
    return 0;
  }
  // `?montrer=<clé>` : le texte que Files porte, dans le journal — pour fondre une correction et le dépôt.
  if (lu !== null && ctx.parametres?.get('montrer') === f.cle) for (const l of lu.split('\n')) ctx.journal(`| ${l}`);
  const g = geste(f.texte, lu, ligne && present ? ligne.empreinte : null);
  const poserLEmpreinte = (noeud: string) =>
    base.insert(lmsDossiers).values({ cle: f.cle, noeud, empreinte: empreinte(f.texte) }).onConflictDoUpdate({ target: lmsDossiers.cle, set: { noeud, empreinte: empreinte(f.texte) } });

  switch (g) {
    case 'poser': {
      ctx.journal(`+ ${f.chemin}`);
      if (!ctx.pourDeVrai) return 1;
      const parent = await f.parent();
      if (!parent) return 1;
      const blob = await uploadFileBlob(ctx.creds, lmsId, octets(f.texte), 'text/markdown');
      const [noeud] = await creer(ctx.creds, lmsId, [{ name: nomPourLeDrive(f.nom), parentId: parent, blobId: blob.blobId, type: 'text/markdown' }]);
      await poserLEmpreinte(noeud);
      return 1;
    }
    case 'aligner':
      if (ctx.pourDeVrai && ligne && ligne.empreinte !== empreinte(f.texte)) await poserLEmpreinte(ligne.noeud);
      return 0;
    case 'remplacer': {
      ctx.journal(`~ ${f.chemin}`);
      if (!ctx.pourDeVrai || !ligne) return 1;
      const blob = await uploadFileBlob(ctx.creds, lmsId, octets(f.texte), 'text/markdown');
      await updateFileNodeBlob(ctx.creds, lmsId, ligne.noeud, blob.blobId);
      await poserLEmpreinte(ligne.noeud);
      return 1;
    }
    case 'garder':
      ctx.journal(`= ${f.chemin} : corrigé sur la plateforme${trace(present, lu, f.texte)}, gardé`);
      return 0;
    case 'conflit':
      ctx.journal(`! ${f.chemin} : corrigé sur la plateforme${trace(present, lu, f.texte)} et changé dans le dépôt — la plateforme gardée`);
      return 0;
  }
}
