import { createHash } from 'node:crypto';
import { and, eq, isNull } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { lmsCategories, lmsPieces, lmsPublications, matieres } from '@/db/schema';
import { jetonAuNomDe } from '@/lib/identite/jeton';
import { stalwartInterne } from '@/lib/identite/mode';
import { trouverLeCompteLms } from '@/lib/lms/arborescence';
import { creer, dossierEnfant, modifier, nomLibre, supprimer, tousLesNoeuds, type Noeud } from '@/lib/lms/fichiers';
import { appliquerLePartage, compteDeSesFichiers, estVisible, mesPublications, partageDe, type Contexte } from '@/lib/lms/publications';
import { downloadFileBlob, uploadFileBlob } from '@/lib/wopi/files';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';
import type { ContexteDeTache } from '@/lib/taches/contexte';

/**
 * **Les publications chez leurs auteurs** (0.42, lot 10.5 ; FOUNDATIONS,
 * 8 nov.) — chaque publication de cours encore dans `lms` se recopie dans
 * *Mes publications* de son auteur, en son nom : l'arborescence de son
 * dossier, chaque fichier octet par octet, relu et comparé ; la base ne
 * suit qu'une fois tout vérifié, puis le partage se pose. **L'original
 * reste** : il se range à part dans un passage suivant.
 *
 * Une publication d'espace reste à l'équipe. `publication=` n'en traite
 * qu'une. Sans `pour-de-vrai`, la tâche dit ce qu'elle ferait.
 */
export async function chezLesAuteurs(ctx: ContexteDeTache): Promise<number> {
  const base = baseSis();
  const domaine = ctx.creds.username.split('@')[1] ?? '';
  const lmsId = await trouverLeCompteLms(ctx.creds, domaine);
  if (!lmsId) throw new Error('Le compte lms est introuvable.');
  const seule = ctx.parametres?.get('publication') ?? null;
  const pubs = await base
    .select()
    .from(lmsPublications)
    .where(and(isNull(lmsPublications.compte), isNull(lmsPublications.espace), ...(seule ? [eq(lmsPublications.id, seule)] : [])));
  const lms = await tousLesNoeuds(ctx.creds, lmsId);
  let faites = 0;
  for (const pub of pubs) {
    if (!pub.dossier || !lms.some((n) => n.id === pub.dossier)) {
      ctx.journal(`! ${pub.auteur} · ${pub.titre} : dossier introuvable dans lms`);
      continue;
    }
    const arbre = sousArbre(lms, pub.dossier);
    const pieces = await base.select({ id: lmsPieces.id, noeud: lmsPieces.noeud }).from(lmsPieces).where(eq(lmsPieces.publicationId, pub.id));
    const horsDuDossier = pieces.filter((p) => !arbre.some((n) => n.id === p.noeud));
    if (horsDuDossier.length) {
      ctx.journal(`! ${pub.auteur} · ${pub.titre} : ${horsDuDossier.length} pièce(s) hors du dossier (en attente) — laissée`);
      continue;
    }
    ctx.journal(`> ${pub.auteur} · ${pub.titre} : ${arbre.filter((n) => n.blobId).length} fichier(s)`);
    if (!ctx.pourDeVrai) continue;
    try {
      await copierUne(ctx, base, lmsId, domaine, pub, arbre, pieces);
      faites++;
      ctx.journal(`= ${pub.titre} : chez son auteur, vérifiée`);
    } catch (error) {
      ctx.journal(`! ${pub.titre} : ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  return faites;
}

/** Le dossier et ce qu'il contient, chaque parent avant ses enfants. */
function sousArbre(noeuds: Noeud[], racine: string): Noeud[] {
  const enfants = new Map<string, Noeud[]>();
  for (const n of noeuds) if (n.parentId) enfants.set(n.parentId, [...(enfants.get(n.parentId) ?? []), n]);
  const ordre = noeuds.filter((n) => n.id === racine);
  for (let i = 0; i < ordre.length; i++) ordre.push(...(enfants.get(ordre[i].id) ?? []));
  return ordre;
}

const empreinte = (octets: ArrayBuffer) => createHash('sha256').update(Buffer.from(octets)).digest('hex');

async function copierUne(
  ctx: ContexteDeTache,
  base: ReturnType<typeof baseSis>,
  lmsId: string,
  domaine: string,
  pub: typeof lmsPublications.$inferSelect,
  arbre: Noeud[],
  pieces: Array<{ id: string; noeud: string }>
): Promise<void> {
  const creds: StalwartCredentials = { serverUrl: stalwartInterne(), authHeader: `Bearer ${(await jetonAuNomDe(pub.auteur, 'lms-chez-les-auteurs')).jeton}`, username: pub.auteur, hasSessionCookie: false, slot: 0, trusted: true };
  const compte = await compteDeSesFichiers(creds);
  const chezLui: Contexte = { base, creds, lmsId: compte, domaine, origine: '' };
  const [[matiere], [categorie]] = await Promise.all([
    base.select({ nom: matieres.nomCourt }).from(matieres).where(eq(matieres.id, pub.matiereId)).limit(1),
    base.select({ nom: lmsCategories.nom }).from(lmsCategories).where(eq(lmsCategories.id, pub.categorieId)).limit(1)
  ]);
  if (!matiere || !categorie) throw new Error('matière ou catégorie introuvable');

  const racine = await mesPublications(chezLui);
  const siens = await tousLesNoeuds(creds, compte);
  const parentMatiere = await dossierEnfant(creds, compte, siens, racine, matiere.nom);
  const parent = await dossierEnfant(creds, compte, siens, parentMatiere, categorie.nom);
  const [dossier] = await creer(creds, compte, [{ name: nomLibre(siens, parent, arbre[0].name), parentId: parent }]);

  const neuf = new Map<string, string>([[arbre[0].id, dossier]]);
  const empreintes = new Map<string, string>();
  try {
    for (const n of arbre.slice(1)) {
      const parentNeuf = neuf.get(n.parentId as string);
      if (!parentNeuf) throw new Error(`parent non copié : ${n.name}`);
      if (!n.blobId) {
        const [id] = await creer(creds, compte, [{ name: n.name, parentId: parentNeuf }]);
        neuf.set(n.id, id);
        continue;
      }
      const type = n.type || 'application/octet-stream';
      const lu = await downloadFileBlob(ctx.creds, lmsId, n.blobId, n.name, type);
      if (!lu.ok) throw new Error(`illisible dans lms : ${n.name}`);
      const octets = await lu.arrayBuffer();
      const { blobId } = await uploadFileBlob(creds, compte, octets, type);
      const [id] = await creer(creds, compte, [{ name: n.name, parentId: parentNeuf, blobId, type }]);
      neuf.set(n.id, id);
      empreintes.set(id, empreinte(octets));
    }
    // Chaque copie relue chez l'auteur, et comparée à l'original.
    const copies = await tousLesNoeuds(creds, compte);
    for (const [id, attendue] of empreintes) {
      const c = copies.find((x) => x.id === id);
      const relu = c?.blobId ? await downloadFileBlob(creds, compte, c.blobId, c.name, c.type || 'application/octet-stream') : null;
      if (!relu?.ok || empreinte(await relu.arrayBuffer()) !== attendue) throw new Error(`copie différente : ${c?.name ?? id}`);
    }
  } catch (error) {
    await supprimer(creds, compte, [dossier]).catch(() => undefined);
    throw error;
  }

  // Tout est vérifié : la base suit, puis le partage se pose.
  await base.transaction(async (tx) => {
    await tx.update(lmsPublications).set({ dossier, compte, partagePose: null }).where(eq(lmsPublications.id, pub.id));
    for (const p of pieces) await tx.update(lmsPieces).set({ noeud: neuf.get(p.noeud) as string }).where(eq(lmsPieces.id, p.id));
  });
  const enSonNom: Contexte = { base, creds, lmsId, domaine, origine: '' };
  await appliquerLePartage(enSonNom, pub.id, estVisible(pub));
  const lesPieces = pieces.map((p) => neuf.get(p.noeud) as string);
  if (lesPieces.length) {
    const { shareWith } = await partageDe(chezLui, { ...pub, compte }, false);
    await modifier(creds, compte, Object.fromEntries(lesPieces.map((n) => [n, { shareWith }])));
  }
}
