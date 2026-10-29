import { eq, inArray } from 'drizzle-orm';
import { banqueFichiers, banqueImages } from '@/db/schema';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';
import { jetonAuNomDe } from '@/lib/identite/jeton';
import { stalwartInterne } from '@/lib/identite/mode';
import type { Acteur } from '@/lib/lms/acces';
import { creer, supprimer, type Noeud } from '@/lib/lms/fichiers';
import { deposer, depotsDeLaSeance, type Depose } from '@/lib/lms/depot';
import { BANQUE, DOSSIER, deposerDansLeContenu, documentsDe, imagesDuDossier, lesFiles, lireLeTexte, sousDossier, type Document, type Files } from '@/lib/lms/contenu';
import { downloadFileBlob } from '@/lib/wopi/files';
import { cleDePlanche, imagesIncluses, liensDeBanque, lirePlanches, nomDeBanque, remplacerLesLiens, renommerLesImages } from '@/lib/sis/banque';

/**
 * **La banque de planches d'un colleur** (chantier 0.30, revu en 0.32) —
 * le dossier `Contenu/Banque/` de **ses** Files : des `.md` dont les
 * planches sont les titres `## Planche N`, modifiables dans l'éditeur.
 * Un fichier déposé d'un geste avec ses images y a son dossier
 * (`Banque/<nom>/`) : deux fichiers n'y mêlent pas leurs `cercle.png`.
 *
 * La copie dans une planche de colle lit le fichier au moment de
 * l'inclusion ; ce qui est copié ne change plus (0.30, point 2).
 *
 * Les fichiers de la banque gelée de 0.30 (en base, et au Drive du centre)
 * passent dans `Contenu/Banque/` à la première lecture de leur auteur, en
 * son nom (`migrer`).
 */
export const TYPES_D_IMAGE = /^(image\/(png|jpeg|webp|gif|svg\+xml)|application\/pdf)$/;
/** Ce qu'un dépôt porte au plus, `.md` et images ensemble. */
export const POIDS_MAX = 20 * 1024 * 1024;

export class BanqueRefusee extends Error {
  constructor(readonly refus: { code: 'nom_invalide' | 'nom_pris' | 'compte_absent' }) {
    super(refus.code);
    this.name = 'BanqueRefusee';
  }
}

export interface FichierRecu {
  nom: string;
  type: string;
  octets: Buffer;
}

export interface FichierDeBanque {
  /** Le nœud du `.md` : ce que *Modifier* ouvre dans l'éditeur. */
  id: string;
  nom: string;
  planches: Array<{ numero: number; texte: string }>;
  images: string[];
}

const sansMd = (nom: string) => nom.replace(/\.md$/i, '');
// Les chemins partent de la racine de *Fichiers* (0.32.9) : la banque est `Contenu/Banque`.
const dansLaBanque = (d: Document) => d.chemin === `${DOSSIER}/${BANQUE}` || d.chemin.startsWith(`${DOSSIER}/${BANQUE}/`);

/** Les documents de la banque, par le nom qui les appelle. */
function documentsDeLaBanque(f: Files): Document[] {
  return documentsDe(f).filter(dansLaBanque);
}

/** **La banque d'un colleur**, ses fichiers et leurs planches, lus à l'instant. */
export async function banqueDe(acteur: Acteur): Promise<FichierDeBanque[]> {
  const f = await lesFiles(acteur);
  await migrer(acteur, f);
  return Promise.all(
    documentsDeLaBanque(f).map(async (d) => ({
      id: d.id,
      nom: sansMd(d.nom),
      planches: lirePlanches(await lireLeTexte(acteur, f, d.id).catch(() => '')).planches,
      images: imagesDuDossier(f, d.parentId).map((n) => n.name)
    }))
  );
}

/** **Déposer à la banque** : un `.md` et ses images, d'un geste, dans `Banque/<nom>/`. */
export async function deposerALaBanque(acteur: Acteur, md: FichierRecu, images: FichierRecu[]): Promise<FichierDeBanque> {
  const nom = nomDeBanque(md.nom);
  if (!nom) throw new BanqueRefusee({ code: 'nom_invalide' });
  const f = await lesFiles(acteur);
  if (documentsDeLaBanque(f).some((d) => sansMd(d.nom) === nom)) throw new BanqueRefusee({ code: 'nom_pris' });
  const banque = await sousDossier(acteur, f, BANQUE);
  const [dossier] = await creer(acteur.creds, f.compte, [{ name: nom, parentId: banque }]);
  f.noeuds.push({ id: dossier, name: nom, parentId: banque });
  const doc = await deposerDansLeContenu(acteur, f, dossier, { nom: `${nom}.md`, type: 'text/markdown', octets: md.octets });
  for (const image of images) await deposerDansLeContenu(acteur, f, dossier, image);
  return { id: doc.id, nom, planches: lirePlanches(md.octets.toString('utf8')).planches, images: images.map((i) => i.nom) };
}

/**
 * **Retirer de la banque** : le `.md` quitte ses Files — avec son dossier
 * `Banque/<nom>/` s'il n'y portait que lui et ses images. Les planches qui
 * l'ont copié gardent leur copie.
 */
export async function retirerDeLaBanque(acteur: Acteur, id: string): Promise<boolean> {
  const f = await lesFiles(acteur);
  const d = documentsDeLaBanque(f).find((x) => x.id === id);
  if (!d) return false;
  const banque = f.noeuds.find((n) => n.parentId === f.racine && n.name === BANQUE && !n.blobId)?.id;
  const seul = d.parentId !== banque && documentsDeLaBanque(f).filter((x) => x.parentId === d.parentId).length === 1 && !f.noeuds.some((n) => n.parentId === d.parentId && !n.blobId);
  await supprimer(acteur.creds, f.compte, [seul ? d.parentId : d.id]);
  return true;
}

/**
 * **Copier les planches de la banque dans une planche de colle** : chaque
 * lien `![[Nom#Planche N]]` du texte devient le texte de la planche, lu à
 * l'instant, précédé de sa source ; ses images entrent au dépôt de la
 * séance — une image déjà déposée (même nom, même taille) n'y entre pas
 * deux fois, un nom pris est renommé et le texte suit. Un lien qui ne se
 * résout pas reste tel quel.
 */
export async function copierDeLaBanque(
  acteur: Acteur,
  seance: { creneauId: string; semaine: string; classe: string },
  markdown: string
): Promise<{ markdown: string; deposes: Array<Depose & { blobId: string }> }> {
  const liens = liensDeBanque(markdown);
  if (!liens.length) return { markdown, deposes: [] };
  const f = await lesFiles(acteur);
  const parNom = new Map(documentsDeLaBanque(f).map((d) => [sansMd(d.nom), d]));
  const textes = new Map<string, string>();

  // Ce que le dépôt de la séance porte déjà : une image de la banque y est
  // reconnue à son nom (ou au nom que le dépôt lui a donné, `cercle-2.png`)
  // et à sa taille. Le blob ne la reconnaît pas : chaque envoi en fait un neuf.
  const depots: Array<{ nom: string; taille: number | null }> = await depotsDeLaSeance(acteur.base, seance.creneauId, seance.semaine);
  const dejaDeposee = (image: { nom: string; taille: number | null }) => {
    const point = image.nom.lastIndexOf('.');
    const [base, ext] = point > 0 ? [image.nom.slice(0, point), image.nom.slice(point)] : [image.nom, ''];
    const memeNom = (nom: string) => nom === image.nom || (nom.startsWith(`${base}-`) && nom.endsWith(ext) && /^\d+$/.test(nom.slice(base.length + 1, nom.length - ext.length)));
    return depots.find((d) => memeNom(d.nom) && d.taille !== null && d.taille === image.taille)?.nom;
  };

  const copies = new Map<string, string>();
  const deposes: Array<Depose & { blobId: string }> = [];
  for (const lien of liens) {
    const cle = cleDePlanche(lien.nom, lien.numero);
    if (copies.has(cle)) continue;
    const d = parNom.get(lien.nom);
    if (!d) continue;
    if (!textes.has(d.id)) textes.set(d.id, await lireLeTexte(acteur, f, d.id));
    const planche = lirePlanches(textes.get(d.id)!).planches.find((p) => p.numero === lien.numero);
    if (!planche) continue;
    const siennes: Noeud[] = imagesDuDossier(f, d.parentId);
    const renommages = new Map<string, string>();
    for (const nomImage of imagesIncluses(planche.texte, new Set(siennes.map((n) => n.name)))) {
      const image = siennes.find((n) => n.name === nomImage)!;
      const taille = image.size ?? null;
      let nomAuDepot = dejaDeposee({ nom: image.name, taille });
      if (!nomAuDepot && image.blobId) {
        // Le blob vient des Files du colleur : il le cite, comme un fichier qu'il déposerait.
        const pose = await deposer(acteur, seance, { blobId: image.blobId, nom: image.name, type: image.type ?? '', taille });
        deposes.push({ ...pose, blobId: image.blobId });
        depots.push(pose);
        nomAuDepot = pose.nom;
      }
      if (nomAuDepot && nomAuDepot !== image.name) renommages.set(image.name, nomAuDepot);
    }
    copies.set(cle, renommerLesImages(planche.texte, renommages));
  }
  return { markdown: remplacerLesLiens(markdown, copies), deposes };
}

// ------------------------------------------------- la banque gelée de 0.30

/** Les mains du centre, qui ont écrit la banque gelée de 0.30 et seules peuvent la relire et la retirer. */
async function mainsDuCentre(): Promise<StalwartCredentials> {
  const compte = process.env.TACHES_COMPTE?.trim();
  if (!compte) throw new Error('TACHES_COMPTE manque — la banque de 0.30 ne se relit pas.');
  const { jeton } = await jetonAuNomDe(compte, 'banque');
  return { serverUrl: stalwartInterne(), authHeader: `Bearer ${jeton}`, username: compte, hasSessionCookie: false, slot: 0, trusted: true };
}

/**
 * **La banque gelée de 0.30 passe dans les Files de son auteur**, quand il
 * la lit : chaque fichier y est écrit en son nom, dans `Banque/<nom>/`, avec
 * ses images — puis retiré de la banque du centre. Un nom déjà pris dans
 * `Contenu/Banque/` y reçoit un nom libre.
 */
async function migrer(acteur: Acteur, f: Files): Promise<void> {
  const auteur = acteur.adresse.toLowerCase();
  const anciens = await acteur.base.select().from(banqueFichiers).where(eq(banqueFichiers.auteur, auteur));
  if (!anciens.length || !acteur.lmsId) return;
  const images = await acteur.base.select().from(banqueImages).where(inArray(banqueImages.fichierId, anciens.map((a) => a.id)));
  const mains = await mainsDuCentre();
  const banque = await sousDossier(acteur, f, BANQUE);
  const pris = new Set(documentsDeLaBanque(f).map((d) => sansMd(d.nom)));
  for (const a of anciens) {
    let nom = a.nom;
    for (let i = 2; pris.has(nom); i++) nom = `${a.nom} (${i})`;
    pris.add(nom);
    const [dossier] = await creer(acteur.creds, f.compte, [{ name: nom, parentId: banque }]);
    f.noeuds.push({ id: dossier, name: nom, parentId: banque });
    await deposerDansLeContenu(acteur, f, dossier, { nom: `${nom}.md`, type: 'text/markdown', octets: Buffer.from(a.texte, 'utf8') });
    for (const image of images.filter((i) => i.fichierId === a.id)) {
      const r = await downloadFileBlob(mains, acteur.lmsId, image.blobId, image.nom, image.type);
      if (!r.ok) throw new Error(`La banque de 0.30 n’a pas rendu ${image.nom} (${r.status}).`);
      const octets = Buffer.from(await r.arrayBuffer());
      await deposerDansLeContenu(acteur, f, dossier, { nom: image.nom, type: image.type, octets });
    }
    await supprimer(mains, acteur.lmsId, [a.noeud]).catch(() => undefined);
    await acteur.base.delete(banqueFichiers).where(eq(banqueFichiers.id, a.id));
  }
}

