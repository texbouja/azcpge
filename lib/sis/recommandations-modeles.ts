import { and, asc, eq, inArray } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { etablissements, inscriptions, lmsDossiers, personnes, recoDemandes, recoModeles, recoOrganismes } from '@/db/schema';
import { droitsDesTaches, oublierLesDroits } from '@/lib/mur/droits-des-taches';
import { compteLms, creer, ECRITURE, lireNoeuds, nomLibre, supprimer, tousLesNoeuds, TOUT, type Droits } from '@/lib/lms/fichiers';
import { GROUPE_DIRECTION } from '@/lib/lms/groupes';
import { dossierRacine, principaux } from '@/lib/lms/publications';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';
import { downloadFileBlob, uploadFileBlob } from '@/lib/wopi/files';
import { champsDuModele, type CleDeChamp } from '@/lib/sis/recommandations-derive';
import { nomAffiche } from '@/lib/sis/noms';

type Base = ReturnType<typeof baseSis>;

/**
 * **Les modèles de lettre** (chantier 0.97, lot 2) — des `.docx` que la
 * direction dépose, dans le Drive du centre, `recommandations/Modèles/`.
 *
 * | qui | droit sur le dossier |
 * | --- | --- |
 * | `sisadmin@` (le compte des tâches) | tout : il pose le dossier et ses fichiers |
 * | la direction (`direction@`) | écrire : elle retouche un modèle depuis *Files* |
 *
 * La plateforme lit toujours **la version courante** du fichier : un modèle
 * retouché dans *Files* vaut aussitôt pour les lettres qui naîtront.
 */
export const DOSSIER_DES_RECOMMANDATIONS = 'recommandations';
export const DOSSIER_DES_MODELES = 'Modèles';
export const TYPE_DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
/** Un modèle est une lettre : quelques dizaines de kilo-octets ; une image d'en-tête peut le porter à quelques méga-octets. */
export const TAILLE_MAX_D_UN_MODELE = 10 * 1024 * 1024;

const SUJET = 'tache:recommandations';
const CLE_DU_DOSSIER = 'reco:modeles';

export class ModeleRefuse extends Error {
  constructor(readonly code: 'drive_absent' | 'pas_un_docx' | 'trop_lourd' | 'modele_inconnu' | 'fichier_perdu' | 'organisme_inconnu' | 'enseignant_inconnu') {
    super(code);
    this.name = 'ModeleRefuse';
  }
}

interface Contexte {
  creds: StalwartCredentials;
  lmsId: string;
  domaine: string;
}

async function contexte(domaine: string): Promise<Contexte> {
  const creds = await droitsDesTaches(SUJET);
  const lmsId = creds ? await compteLms(creds, domaine) : null;
  if (!creds || !lmsId) throw new ModeleRefuse('drive_absent');
  return { creds, lmsId, domaine };
}

const jmap = (ctx: Contexte) => ({ serverUrl: ctx.creds.serverUrl, authHeader: ctx.creds.authHeader, trusted: true });

/** Un `.docx` est un paquet zip : il commence par `PK`. */
export const estUnDocx = (nom: string, octets: Uint8Array) => /\.docx$/i.test(nom) && octets[0] === 0x50 && octets[1] === 0x4b;

async function partageDuDossier(ctx: Contexte): Promise<Record<string, Droits>> {
  const direction = `${GROUPE_DIRECTION}@${ctx.domaine}`;
  const ids = await principaux(ctx.creds, [ctx.creds.username, direction]);
  const partage: Record<string, Droits> = {};
  const moi = ids.get(ctx.creds.username.toLowerCase());
  if (moi) partage[moi] = TOUT;
  const dir = ids.get(direction);
  if (dir) partage[dir] = ECRITURE;
  return partage;
}

/** **Le dossier des modèles**, posé s'il manque — y compris détruit depuis *Files*. */
async function dossierDesModeles(base: Base, ctx: Contexte): Promise<string> {
  const connu = await dossierRacine(base, CLE_DU_DOSSIER);
  if (connu && (await lireNoeuds(ctx.creds, ctx.lmsId, [connu])).length) return connu;
  const noeuds = await tousLesNoeuds(ctx.creds, ctx.lmsId);
  let racine = noeuds.find((n) => n.parentId === null && n.name === DOSSIER_DES_RECOMMANDATIONS && !n.blobId)?.id;
  if (!racine) [racine] = await creer(ctx.creds, ctx.lmsId, [{ name: DOSSIER_DES_RECOMMANDATIONS, parentId: null }]);
  const present = noeuds.find((n) => n.parentId === racine && n.name === DOSSIER_DES_MODELES && !n.blobId)?.id;
  const [id] = present ? [present] : await creer(ctx.creds, ctx.lmsId, [{ name: DOSSIER_DES_MODELES, parentId: racine, shareWith: await partageDuDossier(ctx) }]);
  await base.insert(lmsDossiers).values({ cle: CLE_DU_DOSSIER, noeud: id }).onConflictDoUpdate({ target: lmsDossiers.cle, set: { noeud: id } });
  return id;
}

async function verifierLaVisee(base: Base, organismeId: string | null, enseignantId: string | null) {
  if (organismeId && !(await base.select({ id: recoOrganismes.id }).from(recoOrganismes).where(eq(recoOrganismes.id, organismeId)).limit(1)).length) {
    throw new ModeleRefuse('organisme_inconnu');
  }
  if (
    enseignantId &&
    !(await base.select({ id: personnes.id }).from(personnes).where(and(eq(personnes.id, enseignantId), eq(personnes.statut, 'enseignant'))).limit(1)).length
  ) {
    throw new ModeleRefuse('enseignant_inconnu');
  }
}

/** **Déposer un modèle** : le fichier dans le dossier, la ligne en base. */
export async function deposerUnModele(
  base: Base,
  domaine: string,
  fichier: { nom: string; octets: Uint8Array },
  vise: { nom: string; organismeId: string | null; enseignantId: string | null },
  par: string
): Promise<string> {
  if (!estUnDocx(fichier.nom, fichier.octets)) throw new ModeleRefuse('pas_un_docx');
  if (fichier.octets.byteLength > TAILLE_MAX_D_UN_MODELE) throw new ModeleRefuse('trop_lourd');
  await verifierLaVisee(base, vise.organismeId, vise.enseignantId);
  const ctx = await contexte(domaine);
  try {
    const dossier = await dossierDesModeles(base, ctx);
    const corps = fichier.octets.buffer.slice(fichier.octets.byteOffset, fichier.octets.byteOffset + fichier.octets.byteLength) as ArrayBuffer;
    const blob = await uploadFileBlob(jmap(ctx), ctx.lmsId, corps, TYPE_DOCX);
    const noeuds = await tousLesNoeuds(ctx.creds, ctx.lmsId);
    const nomDuFichier = nomLibre(noeuds, dossier, fichier.nom);
    const [noeud] = await creer(ctx.creds, ctx.lmsId, [{ name: nomDuFichier, parentId: dossier, blobId: blob.blobId, type: TYPE_DOCX }]);
    const id = crypto.randomUUID();
    try {
      await base.insert(recoModeles).values({ id, nom: vise.nom, organismeId: vise.organismeId, enseignantId: vise.enseignantId, noeud, nomDuFichier, deposePar: par });
    } catch (error) {
      await supprimer(ctx.creds, ctx.lmsId, [noeud]).catch(() => undefined);
      throw error;
    }
    return id;
  } catch (error) {
    if (!(error instanceof ModeleRefuse)) oublierLesDroits(SUJET);
    throw error;
  }
}

/** **Retoucher ce qu'un modèle vise** : son nom, son organisme, son enseignant. */
export async function modifierUnModele(base: Base, id: string, vise: { nom: string; organismeId: string | null; enseignantId: string | null }): Promise<void> {
  await verifierLaVisee(base, vise.organismeId, vise.enseignantId);
  const r = await base.update(recoModeles).set(vise).where(eq(recoModeles.id, id)).returning({ id: recoModeles.id });
  if (!r.length) throw new ModeleRefuse('modele_inconnu');
}

/** **Retirer un modèle** : son fichier quitte le dossier, sa ligne la liste. */
export async function retirerUnModele(base: Base, domaine: string, id: string): Promise<void> {
  const [m] = await base.select({ noeud: recoModeles.noeud }).from(recoModeles).where(eq(recoModeles.id, id)).limit(1);
  if (!m) throw new ModeleRefuse('modele_inconnu');
  // Les lettres nées du modèle gardent leur texte : elles en oublient le nom.
  // La ligne part avant le fichier, pour qu'un échec ne laisse pas un modèle
  // sans fichier.
  await base.transaction(async (tx) => {
    await tx.update(recoDemandes).set({ modeleId: null }).where(eq(recoDemandes.modeleId, id));
    await tx.delete(recoModeles).where(eq(recoModeles.id, id));
  });
  const ctx = await contexte(domaine);
  await supprimer(ctx.creds, ctx.lmsId, [m.noeud]);
}

/** **Le fichier courant d'un modèle**, lu au nom du centre. */
export async function lireLeModele(base: Base, domaine: string, id: string): Promise<{ nom: string; octets: Uint8Array }> {
  const [m] = await base.select({ noeud: recoModeles.noeud, nomDuFichier: recoModeles.nomDuFichier }).from(recoModeles).where(eq(recoModeles.id, id)).limit(1);
  if (!m) throw new ModeleRefuse('modele_inconnu');
  const ctx = await contexte(domaine);
  const [n] = await lireNoeuds(ctx.creds, ctx.lmsId, [m.noeud]);
  if (!n?.blobId) throw new ModeleRefuse('fichier_perdu');
  const r = await downloadFileBlob(jmap(ctx), ctx.lmsId, n.blobId, n.name, TYPE_DOCX);
  if (!r.ok) throw new ModeleRefuse('fichier_perdu');
  return { nom: n.name, octets: new Uint8Array(await r.arrayBuffer()) };
}

export interface ModeleListe {
  id: string;
  nom: string;
  organismeId: string | null;
  organisme: string | null;
  enseignantId: string | null;
  enseignant: string | null;
  nomDuFichier: string;
  deposeLe: string;
  /** Le fichier a disparu du Drive (détruit depuis *Files*). */
  perdu: boolean;
  champs: { connus: CleDeChamp[]; inconnus: string[] } | null;
}

/** **La bibliothèque** : chaque modèle, ce qu'il vise, les champs qu'il porte. */
export async function listeDesModeles(base: Base, domaine: string): Promise<ModeleListe[]> {
  const lignes = await base
    .select({
      id: recoModeles.id,
      nom: recoModeles.nom,
      organismeId: recoModeles.organismeId,
      organisme: recoOrganismes.nom,
      enseignantId: recoModeles.enseignantId,
      prenom: personnes.prenom,
      nomDeFamille: personnes.nom,
      noeud: recoModeles.noeud,
      nomDuFichier: recoModeles.nomDuFichier,
      deposeLe: recoModeles.deposeLe
    })
    .from(recoModeles)
    .leftJoin(recoOrganismes, eq(recoOrganismes.id, recoModeles.organismeId))
    .leftJoin(personnes, eq(personnes.id, recoModeles.enseignantId))
    .orderBy(asc(recoModeles.nom));
  if (!lignes.length) return [];
  const ctx = await contexte(domaine);
  const noeuds = new Map((await lireNoeuds(ctx.creds, ctx.lmsId, lignes.map((l) => l.noeud))).map((n) => [n.id, n]));
  return Promise.all(
    lignes.map(async (l) => {
      const n = noeuds.get(l.noeud);
      let champs: ModeleListe['champs'] = null;
      if (n?.blobId) {
        const r = await downloadFileBlob(jmap(ctx), ctx.lmsId, n.blobId, n.name, TYPE_DOCX).catch(() => null);
        if (r?.ok) champs = await champsDuModele(new Uint8Array(await r.arrayBuffer())).catch(() => null);
      }
      return {
        id: l.id,
        nom: l.nom,
        organismeId: l.organismeId,
        organisme: l.organisme,
        enseignantId: l.enseignantId,
        enseignant: l.prenom !== null && l.nomDeFamille !== null ? nomAffiche(l.prenom, l.nomDeFamille) : null,
        nomDuFichier: n?.name ?? l.nomDuFichier,
        deposeLe: l.deposeLe.toISOString(),
        perdu: !n?.blobId,
        champs
      };
    })
  );
}

/**
 * **Le modèle qui convient** (plan § 3) : celui de cet enseignant pour cet
 * organisme, sinon celui de l'enseignant, sinon celui de l'organisme, sinon
 * le modèle général. Plusieurs au même rang : le premier par nom. Pur.
 */
export function modeleQuiConvient<M extends { id: string; nom: string; organismeId: string | null; enseignantId: string | null }>(
  modeles: M[],
  enseignantId: string,
  organismeId: string
): M | null {
  const rang = (m: M) =>
    m.enseignantId === enseignantId && m.organismeId === organismeId
      ? 0
      : m.enseignantId === enseignantId && m.organismeId === null
        ? 1
        : m.enseignantId === null && m.organismeId === organismeId
          ? 2
          : m.enseignantId === null && m.organismeId === null
            ? 3
            : null;
  return (
    modeles
      .map((m) => ({ m, r: rang(m) }))
      .filter((x): x is { m: M; r: number } => x.r !== null)
      .sort((a, b) => a.r - b.r || a.m.nom.localeCompare(b.m.nom, 'fr'))[0]?.m ?? null
  );
}

/** Les organismes, avec le nombre de modèles qui les visent. */
export async function listeDesOrganismes(base: Base) {
  const orgs = await base.select({ id: recoOrganismes.id, nom: recoOrganismes.nom }).from(recoOrganismes).orderBy(asc(recoOrganismes.nom));
  const vises = orgs.length
    ? await base.select({ organismeId: recoModeles.organismeId }).from(recoModeles).where(inArray(recoModeles.organismeId, orgs.map((o) => o.id)))
    : [];
  return orgs.map((o) => ({ ...o, modeles: vises.filter((v) => v.organismeId === o.id).length }));
}

/** Les enseignants du centre, pour viser un modèle. */
export async function enseignantsDuCentre(base: Base) {
  const p = await base
    .select({ id: personnes.id, prenom: personnes.prenom, nom: personnes.nom })
    .from(personnes)
    .where(eq(personnes.statut, 'enseignant'))
    .orderBy(asc(personnes.nom), asc(personnes.prenom));
  return p.map((x) => ({ id: x.id, nom: nomAffiche(x.prenom, x.nom) }));
}

/**
 * **Les établissements**, et leurs élèves de l'année (0.97) : ceux de
 * deuxième année, que les lettres concernent, et tous.
 */
export async function listeDesEtablissements(base: Base, annee: string) {
  const etabs = await base.select({ id: etablissements.id, nom: etablissements.nom }).from(etablissements).orderBy(asc(etablissements.nom));
  const inscrits = await base
    .select({ etablissementId: personnes.etablissementId, anneeDeCycle: inscriptions.anneeDeCycle })
    .from(inscriptions)
    .innerJoin(personnes, eq(personnes.id, inscriptions.personneId))
    .where(eq(inscriptions.annee, annee));
  const compte = (id: string | null, deuxieme: boolean) => inscrits.filter((i) => i.etablissementId === id && (!deuxieme || i.anneeDeCycle === 2)).length;
  return {
    etablissements: etabs.map((e) => ({ ...e, eleves: compte(e.id, false), deuxiemeAnnee: compte(e.id, true) })),
    sansEtablissement: { eleves: compte(null, false), deuxiemeAnnee: compte(null, true) }
  };
}
