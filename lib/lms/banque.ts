import { and, asc, eq, inArray } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type * as schema from '@/db/schema';
import { banqueFichiers, banqueImages, lmsDossiers } from '@/db/schema';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';
import { jetonAuNomDe } from '@/lib/identite/jeton';
import { stalwartInterne } from '@/lib/identite/mode';
import type { Acteur } from '@/lib/lms/acces';
import { LECTURE, creer, supprimer } from '@/lib/lms/fichiers';
import { dossierRacine, principaux } from '@/lib/lms/publications';
import { nomDuDossier } from '@/lib/lms/arborescence';
import { deposer, depotsDeLaSeance, type Depose } from '@/lib/lms/depot';
import { downloadFileBlob, uploadFileBlob } from '@/lib/wopi/files';
import { comptePersonnel, exigerLaPlace } from '@/lib/sis/quota';
import {
  cleDePlanche,
  imagesIncluses,
  liensDeBanque,
  lirePlanches,
  nomDeBanque,
  refusDuFichier,
  remplacerLesLiens,
  renommerLesImages,
  type RefusDeBanque
} from '@/lib/sis/banque';

type Base = PostgresJsDatabase<typeof schema>;

/**
 * **La banque de planches d'un colleur** (chantier 0.30) — le dépôt, le
 * retrait, la lecture, et la copie d'une planche dans une colle.
 *
 * **Le gel** : le texte se garde en base au dépôt, et c'est lui que la copie
 * lit. Les fichiers vivent aussi dans le Drive, `banques/<colleur>/<nom>/`
 * du compte `lms`, **écrits au nom du compte du centre** (`TACHES_COMPTE`,
 * par un jeton que le socle se signe) et partagés en lecture seule au
 * colleur : il les lit dans *Files* sans pouvoir les changer (journal 0.30,
 * 7 oct.).
 */
export const TYPES_D_IMAGE = /^(image\/(png|jpeg|webp|gif)|application\/pdf)$/;
/** Ce qu'un dépôt porte au plus, `.md` et images ensemble. */
export const POIDS_MAX = 20 * 1024 * 1024;

export class BanqueRefusee extends Error {
  constructor(readonly refus: RefusDeBanque | { code: 'nom_pris' | 'compte_absent' | 'planche_inconnue' }) {
    super(refus.code);
    this.name = 'BanqueRefusee';
  }
}

/** Les mains du centre : ce que la banque écrit, elle l'écrit en son nom. */
async function mainsDuCentre(): Promise<StalwartCredentials> {
  const compte = process.env.TACHES_COMPTE?.trim();
  if (!compte) throw new Error('TACHES_COMPTE manque — la banque n’a pas de main pour écrire.');
  const { jeton } = await jetonAuNomDe(compte, 'banque');
  return { serverUrl: stalwartInterne(), authHeader: `Bearer ${jeton}`, username: compte, hasSessionCookie: false, slot: 0, trusted: true };
}

async function retenir(base: Base, cle: string, noeud: string) {
  await base.insert(lmsDossiers).values({ cle, noeud }).onConflictDoUpdate({ target: lmsDossiers.cle, set: { noeud } });
}

/** `banques/<colleur>/`, créé au premier dépôt, en lecture seule au colleur. */
async function dossierDuColleur(mains: StalwartCredentials, base: Base, lmsId: string, adresse: string): Promise<string> {
  const cle = `banque:${adresse.toLowerCase()}`;
  const connu = await dossierRacine(base, cle);
  if (connu) return connu;
  let racine = await dossierRacine(base, 'racine:banques');
  if (!racine) {
    [racine] = await creer(mains, lmsId, [{ name: 'banques', parentId: null }]);
    await retenir(base, 'racine:banques', racine);
  }
  const principal = (await principaux(mains, [adresse])).get(adresse.toLowerCase());
  if (!principal) throw new BanqueRefusee({ code: 'compte_absent' });
  const [id] = await creer(mains, lmsId, [{ name: nomDuDossier(adresse), parentId: racine, shareWith: { [principal]: LECTURE } }]);
  await retenir(base, cle, id);
  return id;
}

export interface FichierRecu {
  nom: string;
  type: string;
  octets: Buffer;
}

export interface FichierDeBanque {
  id: string;
  nom: string;
  planches: Array<{ numero: number; texte: string }>;
  images: string[];
  deposeLe: Date;
}

/** **La banque d'un colleur**, ses fichiers par nom. */
export async function banqueDe(base: Base, adresse: string): Promise<FichierDeBanque[]> {
  const fichiers = await base
    .select()
    .from(banqueFichiers)
    .where(eq(banqueFichiers.auteur, adresse.toLowerCase()))
    .orderBy(asc(banqueFichiers.nom));
  const images = fichiers.length
    ? await base.select({ fichierId: banqueImages.fichierId, nom: banqueImages.nom }).from(banqueImages).where(inArray(banqueImages.fichierId, fichiers.map((f) => f.id)))
    : [];
  return fichiers.map((f) => ({
    id: f.id,
    nom: f.nom,
    planches: lirePlanches(f.texte).planches,
    images: images.filter((i) => i.fichierId === f.id).map((i) => i.nom),
    deposeLe: f.deposeLe
  }));
}

/** **Déposer à la banque** : un `.md` et ses images, d'un geste ; refusé tel quel s'il ne peut y entrer. */
export async function deposerALaBanque(acteur: Acteur, md: FichierRecu, images: FichierRecu[]): Promise<FichierDeBanque> {
  if (!acteur.lmsId) throw new BanqueRefusee({ code: 'compte_absent' });
  const texte = md.octets.toString('utf8');
  const refus = refusDuFichier(md.nom, texte, images.map((i) => i.nom));
  if (refus) throw new BanqueRefusee(refus);
  const nom = nomDeBanque(md.nom)!;
  const auteur = acteur.adresse.toLowerCase();
  const [pris] = await acteur.base
    .select({ id: banqueFichiers.id })
    .from(banqueFichiers)
    .where(and(eq(banqueFichiers.auteur, auteur), eq(banqueFichiers.nom, nom)))
    .limit(1);
  if (pris) throw new BanqueRefusee({ code: 'nom_pris' });
  await exigerLaPlace(acteur.creds, acteur.base, [md, ...images].reduce((s, f) => s + f.octets.length, 0), 'lms');

  const mains = await mainsDuCentre();
  const lmsId = acteur.lmsId;
  const colleur = await dossierDuColleur(mains, acteur.base, lmsId, auteur);
  const [dossier] = await creer(mains, lmsId, [{ name: nom, parentId: colleur }]);
  try {
    const envoyes = await Promise.all(
      [md, ...images].map(async (f) => ({ f, blob: await uploadFileBlob(mains, lmsId, new Uint8Array(f.octets).buffer, f.type || 'application/octet-stream') }))
    );
    const noeuds = await creer(
      mains,
      lmsId,
      envoyes.map(({ f, blob }) => ({ name: f.nom, parentId: dossier, blobId: blob.blobId, type: f.type }))
    );
    const id = crypto.randomUUID();
    await acteur.base.transaction(async (tx) => {
      await tx.insert(banqueFichiers).values({ id, auteur, nom, texte, noeud: dossier });
      if (images.length) {
        await tx.insert(banqueImages).values(
          images.map((f, i) => ({ fichierId: id, nom: f.nom, blobId: envoyes[i + 1].blob.blobId, noeud: noeuds[i + 1], type: f.type, taille: f.octets.length }))
        );
      }
    });
    return { id, nom, planches: lirePlanches(texte).planches, images: images.map((i) => i.nom), deposeLe: new Date() };
  } catch (erreur) {
    // Rien de neuf ne reste au Drive si le dépôt n'aboutit pas.
    await supprimer(mains, lmsId, [dossier]).catch(() => undefined);
    throw erreur;
  }
}

/** **Retirer de la banque** : le dossier quitte le Drive, le nom redevient libre. Les planches déjà copiées gardent leur copie. */
export async function retirerDeLaBanque(acteur: Acteur, id: string): Promise<boolean> {
  const [f] = await acteur.base
    .select()
    .from(banqueFichiers)
    .where(and(eq(banqueFichiers.id, id), eq(banqueFichiers.auteur, acteur.adresse.toLowerCase())))
    .limit(1);
  if (!f) return false;
  if (acteur.lmsId) await supprimer(await mainsDuCentre(), acteur.lmsId, [f.noeud]).catch(() => undefined);
  await acteur.base.delete(banqueFichiers).where(eq(banqueFichiers.id, f.id));
  return true;
}

/**
 * **Copier les planches de la banque dans une planche de colle** : chaque
 * lien `![[Nom#Planche N]]` du texte devient le texte de la planche,
 * précédé de sa source ; ses images entrent au dépôt de la séance — une
 * image déjà déposée (même nom, même taille) n'y entre pas deux fois, un nom pris est
 * renommé et le texte suit. Un lien qui ne se résout pas reste tel quel.
 */
export async function copierDeLaBanque(
  acteur: Acteur,
  seance: { creneauId: string; semaine: string; classe: string },
  markdown: string
): Promise<{ markdown: string; deposes: Array<Depose & { blobId: string }> }> {
  const liens = liensDeBanque(markdown);
  if (!liens.length) return { markdown, deposes: [] };
  const auteur = acteur.adresse.toLowerCase();
  const noms = [...new Set(liens.map((l) => l.nom))];
  const fichiers = await acteur.base.select().from(banqueFichiers).where(eq(banqueFichiers.auteur, auteur));
  const parNom = new Map(fichiers.filter((f) => noms.includes(f.nom)).map((f) => [f.nom, f]));
  const images = parNom.size
    ? await acteur.base.select().from(banqueImages).where(inArray(banqueImages.fichierId, [...parNom.values()].map((f) => f.id)))
    : [];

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
  // Le colleur ne peut citer un blob que le compte du centre a déposé
  // (« not an owner », relevé 0.30) : l'image passe par son compte, comme
  // un fichier qu'il déposerait lui-même.
  let mains: StalwartCredentials | null = null;
  let personnel: string | null = null;
  const versLeColleur = async (image: { blobId: string; nom: string; type: string }) => {
    mains ??= await mainsDuCentre();
    personnel ??= await comptePersonnel(acteur.creds);
    if (!personnel || !acteur.lmsId) throw new BanqueRefusee({ code: 'compte_absent' });
    const r = await downloadFileBlob(mains, acteur.lmsId, image.blobId, image.nom, image.type);
    if (!r.ok) throw new Error(`La banque n’a pas rendu ${image.nom} (${r.status}).`);
    return (await uploadFileBlob(acteur.creds, personnel, await r.arrayBuffer(), image.type)).blobId;
  };
  for (const lien of liens) {
    const cle = cleDePlanche(lien.nom, lien.numero);
    if (copies.has(cle)) continue;
    const f = parNom.get(lien.nom);
    const planche = f && lirePlanches(f.texte).planches.find((p) => p.numero === lien.numero);
    if (!f || !planche) continue;
    const siennes = images.filter((i) => i.fichierId === f.id);
    const renommages = new Map<string, string>();
    for (const nomImage of imagesIncluses(planche.texte, new Set(siennes.map((i) => i.nom)))) {
      const image = siennes.find((i) => i.nom === nomImage)!;
      let nomAuDepot = dejaDeposee(image);
      if (!nomAuDepot) {
        const blobId = await versLeColleur(image);
        const pose = await deposer(acteur, seance, { blobId, nom: image.nom, type: image.type, taille: image.taille });
        deposes.push({ ...pose, blobId });
        depots.push(pose);
        nomAuDepot = pose.nom;
      }
      if (nomAuDepot !== image.nom) renommages.set(image.nom, nomAuDepot);
    }
    copies.set(cle, renommerLesImages(planche.texte, renommages));
  }
  return { markdown: remplacerLesLiens(markdown, copies), deposes };
}
