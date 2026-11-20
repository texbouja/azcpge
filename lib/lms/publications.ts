import { mettreALaCorbeille } from '@/lib/lms/corbeille';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { dejaNotifie, elevesDuPublic, lienDAvis, notifierLesEleves } from '@/lib/notifications/aux-eleves';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type * as schema from '@/db/schema';
import {
  classes,
  cohortes,
  fils,
  cohortesAnimateurs,
  cohortesMembres,
  inscriptions,
  lmsAnnonces,
  lmsCategories,
  lmsDossiers,
  lmsDroits,
  lmsPieces,
  lmsPublications,
  lmsPublicationsClasses,
  lmsPublicationsCohortes,
  matieres,
  personnes
} from '@/db/schema';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';
import { exigerLaPlaceDesPieces, marquerARefaire } from '@/lib/sis/quota';
import { serverStalwartJmap } from '@/lib/stalwart/jmap-server';
import { fetchJmapSession } from '@/lib/stalwart/jmap-api';
import { expedierCourrier } from '@/lib/sis/courrier';
import { adressesDuPublic, emettre } from '@/lib/lms/annonces';
import { GROUPE_DIRECTION, groupeDePromotion } from '@/lib/lms/groupes';
import { plafondRefuse, replier } from '@/lib/lms/cohortes';
import {
  type Droits,
  ECRITURE,
  FichiersRefuses,
  LECTURE,
  TOUT,
  creer,
  dossierEnfant,
  lireNoeuds,
  lirePartages,
  modifier,
  nomLibre,
  supprimer,
  tousLesNoeuds
} from '@/lib/lms/fichiers';
import { logger } from '@/lib/logger';
import type { FormulaireImporte } from '@/lib/formulaires/import';
import { poserLeQuiz, rendreLeQuizVisible, retirerLeQuiz, suivreLePublic } from '@/lib/lms/quiz-publie';

type Base = PostgresJsDatabase<typeof schema>;

/**
 * **La publication, du geste au partage** (plan 0.20, §§ 3, 8, 9).
 *
 * Une publication est un dossier dans le compte `lms`, sous le dossier de son
 * auteur ou d'un espace commun :
 *
 *     <racine>/<Matière>/<Catégorie>/<Titre>/pièces…     (dossier du professeur)
 *     <racine>/<Catégorie>/<Titre>/pièces…               (espace commun)
 *
 * **Visible, c'est partagé.** Tant que le dossier n'est pas partagé en lecture
 * aux promotions visées, aucun élève ne le lit, ni dans le LMS ni dans Files ;
 * la direction l'obtient au même instant qu'eux. Une pièce qui a son heure à
 * elle attend dans `À venir`, hors du dossier partagé, et le rejoint à son
 * heure.
 *
 * Tout se fait au nom de `ctx.creds` : l'auteur qui publie, l'administration
 * qui retire, ou la clé que l'auteur a déléguée au minuteur.
 */
export interface Contexte {
  base: Base;
  creds: StalwartCredentials;
  /** L'identifiant du compte `lms`. */
  lmsId: string;
  domaine: string;
  /** L'adresse publique du socle, pour le lien des avis. */
  origine: string;
}

export const DOSSIER_A_VENIR = 'À venir';

/**
 * **Le contexte sur le compte du dossier** (0.42, lot 10.3) : le dossier d'une
 * publication vit dans `lms`, ou chez son auteur (`compte`). Tout ce qui
 * touche à ses nœuds passe par lui.
 */
export const surSonCompte = <C extends { lmsId: string }>(ctx: C, pub: { compte?: string | null }): C => (pub.compte ? { ...ctx, lmsId: pub.compte } : ctx);

export class PublicationRefusee extends Error {
  constructor(
    message: string,
    readonly code: string,
    /** Le plafond de destinataires, quand c'est lui qui refuse. */
    readonly max?: number
  ) {
    super(message);
    this.name = 'PublicationRefusee';
  }
}

export interface PieceEntree {
  blobId: string;
  nom: string;
  type: string;
  /** Heure murale, `YYYY-MM-DDTHH:MM` — vide : avec la publication. */
  programmeePour: string | null;
  /**
   * Ses compagnons (0.32.4) : les images et le PDF d'un document joint
   * depuis Contenu — posés à côté de lui, publiés et retirés avec lui.
   */
  compagnons?: Array<{ blobId: string; nom: string; type: string }>;
}

/** Les octets de toutes les pièces, compagnons compris : le quota les compte tous. */
export const blobsDesPieces = (pieces: PieceEntree[]) => pieces.flatMap((p) => [p.blobId, ...(p.compagnons ?? []).map((c) => c.blobId)]);

export interface DroitEntree {
  adresse: string;
  acces: 'lecture' | 'ecriture';
}

export interface EntreePublication {
  annee: string;
  matiereId: string;
  classeIds: string[];
  /** Les cohortes visées (0.20.1) ; vide pour une publication de cours ou d'espace. */
  cohorteIds: string[];
  espace: string | null;
  categorieId: string;
  titre: string;
  description: string | null;
  programmeePour: string | null;
  prevenir: boolean;
  directionAccede: boolean;
  /** Les encadrés `[!solution]` se lisent (0194). */
  solutions: boolean;
  droits: DroitEntree[];
  pieces: PieceEntree[];
  /** **Le quiz qu'elle porte** (0.68.4), lu de son fichier ; catégorie *Quiz*. */
  quiz?: { corps: FormulaireImporte['corps']; document: string; fuseau: string };
  /**
   * **Un quiz d'avant** (0.68.4, lot 5) : déjà publié, ses copies rendues,
   * il rejoint une publication sans renaître ni prévenir personne — elle
   * paraît à sa date à lui.
   */
  quizDejaPublie?: { formulaireId: string; document: string; publieeLe: Date };
}

// ---------------------------------------------------------------- dossiers

/** L'identifiant d'un dossier racine, ou du compte `lms` (`compte`). */
export async function dossierRacine(base: Base, cle: string): Promise<string | null> {
  const [ligne] = await base.select({ noeud: lmsDossiers.noeud }).from(lmsDossiers).where(eq(lmsDossiers.cle, cle)).limit(1);
  return ligne?.noeud ?? null;
}

export const cleDuProfesseur = (adresse: string) => `professeur:${adresse.toLowerCase()}`;
export const cleDeLEspace = (espace: string) => `espace:${espace}`;

// ---------------------------------------------------------------- principaux

/** Le dossier de ses publications, à la racine de ses fichiers (0.42, § 2.2). */
export const MES_PUBLICATIONS = 'Mes publications';

/** **Le compte de fichiers de qui agit** : le sien. */
export async function compteDeSesFichiers(creds: StalwartCredentials): Promise<string> {
  const session = await fetchJmapSession(creds.serverUrl, creds.authHeader, { trusted: creds.trusted });
  const id = session?.primaryAccounts?.['urn:ietf:params:jmap:filenode'];
  if (!id) throw new PublicationRefusee('Le document de session ne dit pas le compte de fichiers.', 'session');
  return id;
}

/** *Mes publications*, à la racine de son compte : à lui seul, créé au besoin. */
export async function mesPublications(ctx: Contexte): Promise<string> {
  const noeuds = await tousLesNoeuds(ctx.creds, ctx.lmsId);
  const la = noeuds.find((n) => n.parentId === null && n.name === MES_PUBLICATIONS && !n.blobId);
  if (la) return la.id;
  const [id] = await creer(ctx.creds, ctx.lmsId, [{ name: MES_PUBLICATIONS, parentId: null }]);
  return id;
}

async function compteDeLActeur(creds: StalwartCredentials): Promise<string> {
  const session = await fetchJmapSession(creds.serverUrl, creds.authHeader, { trusted: creds.trusted });
  const id =
    session?.primaryAccounts?.['urn:ietf:params:jmap:principals'] ??
    session?.primaryAccounts?.['urn:stalwart:jmap'] ??
    Object.keys(session?.accounts ?? {})[0];
  if (!id) throw new PublicationRefusee('Le document de session ne dit pas le compte courant.', 'session');
  return id;
}

/**
 * Les identifiants Stalwart de quelques adresses — groupes ou personnes. Un
 * professeur les trouve par `Principal/query` sur l'adresse (mesuré le
 * 24 sept.) ; l'annuaire, lui, ne lui est pas ouvert.
 */
export async function principaux(creds: StalwartCredentials, adresses: string[]): Promise<Map<string, string>> {
  const uniques = [...new Set(adresses.map((a) => a.toLowerCase()))];
  if (uniques.length === 0) return new Map();
  const accountId = await compteDeLActeur(creds);
  const trouves = new Map<string, string>();
  // Stalwart borne une requête à seize appels (`maxCallsInRequest`).
  for (let debut = 0; debut < uniques.length; debut += 15) {
    const reponses = (await serverStalwartJmap(
      creds,
      uniques.slice(debut, debut + 15).map((email, i) => ['Principal/query', { accountId, filter: { email } }, `p${debut + i}`]),
      ['urn:ietf:params:jmap:core', 'urn:ietf:params:jmap:principals']
    )) as unknown as Array<[string, { ids?: string[] }, string]>;
    for (const [, r, tag] of reponses) {
      const id = r?.ids?.[0];
      if (id) trouves.set(uniques[Number(tag.slice(1))], id);
    }
  }
  return trouves;
}

/** **Qui est derrière quelques identifiants** de l'annuaire (0.42, lot 5) : leur adresse, ou leur nom. Les inconnus manquent. */
export async function nomsDesPrincipaux(creds: StalwartCredentials, ids: string[]): Promise<Map<string, string>> {
  const uniques = [...new Set(ids)];
  if (uniques.length === 0) return new Map();
  const accountId = await compteDeLActeur(creds);
  const [[, r]] = (await serverStalwartJmap(creds, [['Principal/get', { accountId, ids: uniques, properties: ['name', 'email'] }, 'p']], [
    'urn:ietf:params:jmap:core',
    'urn:ietf:params:jmap:principals'
  ])) as unknown as Array<[string, { list?: Array<{ id: string; name?: string; email?: string }> }, string]>;
  return new Map((r?.list ?? []).map((p) => [p.id, p.email || p.name || p.id]));
}

// ---------------------------------------------------------------- partage

async function promotionsDesClasses(base: Base, classeIds: string[]): Promise<string[]> {
  if (classeIds.length === 0) return [];
  const lignes = await base
    .select({ annee: classes.annee, adresseGroupe: classes.adresseGroupe })
    .from(classes)
    .where(inArray(classes.id, classeIds));
  return lignes.filter((c) => c.adresseGroupe).map((c) => groupeDePromotion(c.adresseGroupe as string, c.annee));
}

/**
 * **Pose le partage du dossier d'une publication.** L'écriture des collègues
 * désignés est posée dès la création ; la lecture — promotions, direction,
 * personnes ajoutées — seulement quand la publication est visible.
 *
 * **Le titulaire y figure toujours, avec tous les droits** — l'auteur, ou le
 * groupe de l'espace commun. Dans le compte `lms`, un nœud qui porte son
 * propre partage cesse d'hériter de celui de son parent (mesuré le 24 sept.) :
 * sans cela, l'auteur perdrait la main sur sa publication dès qu'il la
 * partage, et ni lui ni sa clé ne pourraient plus la retirer.
 *
 * Ce que l'auteur a partagé lui-même dans Files reste : le LMS retient ce
 * qu'il a posé (`partagePose`) et ne réécrit que cela (0.42, lot 8).
 *
 * Rend les adresses que l'annuaire n'a pas su nommer.
 */
export async function appliquerLePartage(ctx: Contexte, publicationId: string, visible: boolean): Promise<string[]> {
  const [pub] = await ctx.base.select().from(lmsPublications).where(eq(lmsPublications.id, publicationId)).limit(1);
  if (!pub?.dossier) throw new PublicationRefusee('Publication sans dossier.', 'sans_dossier');
  ctx = surSonCompte(ctx, pub);
  const { shareWith, inconnues } = await partageDe(ctx, pub, visible);
  // Ce que l'auteur a partagé lui-même dans Files reste (0.42, § 3, 6) : le LMS ne réécrit que ses entrées.
  const pose = (await lirePartages(ctx.creds, ctx.lmsId, [pub.dossier])).get(pub.dossier) ?? {};
  const final = { ...partagesDeLAuteur(pose, pub.partagePose ?? null), ...shareWith };
  try {
    await modifier(ctx.creds, ctx.lmsId, { [pub.dossier]: { shareWith: final } });
    await ctx.base.update(lmsPublications).set({ partagePose: shareWith }).where(eq(lmsPublications.id, publicationId));
    // Chez son auteur, son compte doit entrer dans la session des membres des groupes lecteurs (0.42, lot 10.2) ;
    // un échec ne retient pas la publication : la nuit le rattrape.
    if (pub.compte) await faireVoirLesLecteurs(ctx.base, pub.compte, Object.keys(shareWith));
  } catch (error) {
    const max = error instanceof FichiersRefuses ? plafondRefuse(error.message) : null;
    if (max !== null) throw new PublicationRefusee('Trop de destinataires pour un partage.', 'trop_de_destinataires', max);
    throw error;
  }
  return inconnues;
}

/**
 * **Les cohortes visées, en destinataires** (0.20.1, lot 3). Les encadrants
 * qu'une cohorte laisse `editer` écrivent dès la création ; les autres, et
 * les membres, lisent quand la publication est visible. Les membres qui
 * couvrent une classe entière cèdent la place à sa promotion : une entrée au
 * lieu de trente (plan § 3 bis).
 */
export async function destinatairesDesCohortes(
  base: Base,
  publicationId: string,
  annee: string
): Promise<{ ecriture: string[]; lecture: string[]; promotions: string[] }> {
  const visees = await base
    .select({ id: cohortes.id, droitAnimateurs: cohortes.droitAnimateurs })
    .from(lmsPublicationsCohortes)
    .innerJoin(cohortes, eq(cohortes.id, lmsPublicationsCohortes.cohorteId))
    .where(eq(lmsPublicationsCohortes.publicationId, publicationId));
  if (visees.length === 0) return { ecriture: [], lecture: [], promotions: [] };
  const ids = visees.map((k) => k.id);
  const editer = new Set(visees.filter((k) => k.droitAnimateurs === 'editer').map((k) => k.id));

  const [membres, animateurs] = await Promise.all([
    base
      .select({ personneId: cohortesMembres.personneId, email: personnes.email })
      .from(cohortesMembres)
      .innerJoin(personnes, eq(personnes.id, cohortesMembres.personneId))
      .where(inArray(cohortesMembres.cohorteId, ids)),
    base
      .select({ cohorteId: cohortesAnimateurs.cohorteId, email: personnes.email })
      .from(cohortesAnimateurs)
      .innerJoin(personnes, eq(personnes.id, cohortesAnimateurs.personneId))
      .where(inArray(cohortesAnimateurs.cohorteId, ids))
  ]);

  const emailDe = new Map(membres.map((m) => [m.personneId, m.email.toLowerCase()]));
  // Les classes de l'année où sont les membres, puis tous leurs inscrits.
  const leursClasses = emailDe.size
    ? await base
        .selectDistinct({ classeId: inscriptions.classeId })
        .from(inscriptions)
        .where(and(eq(inscriptions.annee, annee), inArray(inscriptions.personneId, [...emailDe.keys()])))
    : [];
  const inscrits = leursClasses.length
    ? await base
        .select({ classeId: inscriptions.classeId, personneId: inscriptions.personneId })
        .from(inscriptions)
        .where(and(eq(inscriptions.annee, annee), inArray(inscriptions.classeId, leursClasses.map((c) => c.classeId))))
    : [];
  const parClasse = new Map<string, string[]>();
  for (const i of inscrits) parClasse.set(i.classeId, [...(parClasse.get(i.classeId) ?? []), i.personneId]);
  const { classes: entieres, restants } = replier(new Set(emailDe.keys()), parClasse);

  return {
    ecriture: animateurs.filter((a) => editer.has(a.cohorteId)).map((a) => a.email.toLowerCase()),
    lecture: [...animateurs.filter((a) => !editer.has(a.cohorteId)).map((a) => a.email.toLowerCase()), ...restants.map((p) => emailDe.get(p) as string)],
    promotions: await promotionsDesClasses(base, entieres)
  };
}

/**
 * **Adressée aux élèves** : hors espace commun, à une classe ou à une
 * cohorte. Un espace commun est entre professeurs (0.20, § 8 ; 0.20.4).
 */
export function adresseeAuxEleves(espace: string | null, classes: number, cohortes: number): boolean {
  return !espace && (classes > 0 || cohortes > 0);
}

/**
 * **Ce qu'un espace commun refuse** : il est entre professeurs (0.20.4) —
 * ni classe, ni cohorte, ni courrier aux élèves. Rend les champs fautifs.
 */
export function refusDeLEspace(classes: number, cohortes: number, prevenir: boolean): string[] {
  return [classes > 0 && 'classeIds', cohortes > 0 && 'cohorteIds', prevenir && 'prevenir'].filter((c): c is string => !!c);
}

/**
 * **Les groupes qui lisent une publication visible** : ses promotions, et
 * `direction@` avec elles — la direction lit ce que lisent les élèves, rien
 * d'autre (0.20, § 8) ; sauf si l'auteur la lui ferme (0.20.7). Une
 * publication d'espace, ou adressée à des personnes seules, n'ouvre aucun
 * groupe.
 */
export function groupesEnLecture(
  espace: string | null,
  promotions: string[],
  classes: number,
  cohortes: number,
  directionAccede = true
): string[] {
  if (!adresseeAuxEleves(espace, classes, cohortes)) return [];
  return [...new Set(promotions), ...(directionAccede ? [GROUPE_DIRECTION] : [])];
}

/** Le remède au compte neuf (0.42, lot 10.2), au nom du compte des tâches ; jamais bloquant. */
export async function faireVoirLesLecteurs(base: Base, compte: string, lecteurs: string[]): Promise<void> {
  try {
    const { droitsDesTaches } = await import('@/lib/mur/droits-des-taches');
    const { faireVoirAuxGroupes } = await import('@/lib/partages/compte-neuf');
    const taches = await droitsDesTaches('lms:groupes');
    if (taches) await faireVoirAuxGroupes(base, taches, compte, lecteurs);
  } catch (error) {
    logger.warn('LMS : les membres d’un groupe ne voient pas encore un compte', { compte, error: error instanceof Error ? error.message : 'inconnu' });
  }
}

/**
 * **Les entrées que l'auteur a posées lui-même** sur le dossier : celles que
 * le LMS n'a pas écrites la dernière fois. Sans mémoire du LMS, aucune — tout
 * le partage posé passe pour le sien. Pur.
 */
export function partagesDeLAuteur(pose: Record<string, Droits>, poseParLeLms: Record<string, Droits> | null): Record<string, Droits> {
  if (!poseParLeLms) return {};
  return Object.fromEntries(Object.entries(pose).filter(([id]) => !(id in poseParLeLms)));
}

/** Le partage d'une publication, lecteurs compris quand elle est visible. */
export async function partageDe(
  ctx: Contexte,
  pub: typeof lmsPublications.$inferSelect,
  visible: boolean
): Promise<{ shareWith: Record<string, Droits>; inconnues: string[] }> {
  const publicationId = pub.id;
  const [lesClasses, lesDroits, lesCohortes] = await Promise.all([
    ctx.base.select({ classeId: lmsPublicationsClasses.classeId }).from(lmsPublicationsClasses).where(eq(lmsPublicationsClasses.publicationId, publicationId)),
    ctx.base.select().from(lmsDroits).where(eq(lmsDroits.publicationId, publicationId)),
    ctx.base.select({ id: lmsPublicationsCohortes.cohorteId }).from(lmsPublicationsCohortes).where(eq(lmsPublicationsCohortes.publicationId, publicationId))
  ]);

  const parCohortes = await destinatairesDesCohortes(ctx.base, publicationId, pub.annee);
  const voulus = new Map<string, Droits>();
  voulus.set(pub.auteur.toLowerCase(), TOUT);
  if (pub.espace) voulus.set(`${pub.espace}@${ctx.domaine}`, TOUT);
  for (const adresse of [...lesDroits.filter((d) => d.acces === 'ecriture').map((d) => d.adresse.toLowerCase()), ...parCohortes.ecriture]) {
    if (!voulus.has(adresse)) voulus.set(adresse, ECRITURE);
  }

  if (visible) {
    const promotions = [...(await promotionsDesClasses(ctx.base, lesClasses.map((c) => c.classeId))), ...parCohortes.promotions];
    for (const g of groupesEnLecture(pub.espace, promotions, lesClasses.length, lesCohortes.length, pub.directionAccede)) voulus.set(`${g}@${ctx.domaine}`, LECTURE);
    for (const adresse of [...lesDroits.filter((d) => d.acces === 'lecture').map((d) => d.adresse.toLowerCase()), ...parCohortes.lecture]) {
      if (!voulus.has(adresse)) voulus.set(adresse, LECTURE);
    }
  }

  const ids = await principaux(ctx.creds, [...voulus.keys()]);
  const shareWith: Record<string, Droits> = {};
  const inconnues: string[] = [];
  for (const [adresse, droits] of voulus) {
    const id = ids.get(adresse);
    if (id) shareWith[id] = droits;
    else inconnues.push(adresse);
  }

  if (!Object.values(shareWith).some((d) => d.mayShare)) {
    throw new PublicationRefusee('Le titulaire de la publication est introuvable dans l’annuaire.', 'titulaire_inconnu');
  }
  return { shareWith, inconnues };
}

// ---------------------------------------------------------------- avis

/** Les adresses des élèves inscrits dans des classes. */
async function elevesDesClasses(base: Base, classeIds: string[]): Promise<Map<string, string[]>> {
  const parClasse = new Map<string, string[]>();
  if (classeIds.length === 0) return parClasse;
  const lignes = await base
    .select({ classeId: inscriptions.classeId, email: personnes.email })
    .from(inscriptions)
    .innerJoin(personnes, eq(personnes.id, inscriptions.personneId))
    .innerJoin(classes, and(eq(classes.id, inscriptions.classeId), eq(classes.annee, inscriptions.annee)))
    .where(inArray(inscriptions.classeId, classeIds));
  for (const l of lignes) parClasse.set(l.classeId, [...(parClasse.get(l.classeId) ?? []), l.email]);
  return parClasse;
}

/**
 * **Un courrier par classe visée**, aux élèves en copie cachée, avec le lien
 * de leur cours. C'est le porteur de notification du socle (0.04.2) : un
 * message qui arrive fait sonner un téléphone.
 */
export async function envoyerAvis(
  ctx: Contexte,
  auteur: string,
  publicationId: string,
  sujet: string,
  corps: (lien: string) => string
): Promise<number> {
  const [pub] = await ctx.base.select().from(lmsPublications).where(eq(lmsPublications.id, publicationId)).limit(1);
  if (!pub) return 0;
  const lesClasses = await ctx.base
    .select({ classeId: lmsPublicationsClasses.classeId })
    .from(lmsPublicationsClasses)
    .where(eq(lmsPublicationsClasses.publicationId, publicationId));
  const eleves = await elevesDesClasses(ctx.base, lesClasses.map((c) => c.classeId));
  let envoyes = 0;
  for (const [classeId, adresses] of eleves) {
    if (adresses.length === 0) continue;
    // Marqué pour l'audimat (0.04.8) : une arrivée par le courrier se distingue.
    const lien = lienDAvis(`${ctx.origine}/lms/cours/${classeId}/${pub.matiereId}`);
    await expedierCourrier(ctx.creds, { destinataire: auteur, copiesCachees: adresses, sujet, corps: corps(lien), lien });
    envoyes += adresses.length;
  }
  return envoyes;
}

/**
 * **L'avis d'une publication** : le courrier aux élèves des classes visées,
 * un par classe ; aux membres et animateurs des activités visées, un pour
 * toutes ; et l'annonce au **Flux** (0.34), une seule par publication, même
 * rendue visible de nouveau. L'annonce passe avant les courriers : un
 * courrier qui échoue ne la retient pas.
 */
async function avisDePublication(ctx: Contexte, publicationId: string): Promise<void> {
  const [ligne] = await ctx.base
    .select({ pub: lmsPublications, categorie: lmsCategories.nom, matiere: matieres.nom })
    .from(lmsPublications)
    .innerJoin(lmsCategories, eq(lmsCategories.id, lmsPublications.categorieId))
    .innerJoin(matieres, eq(matieres.id, lmsPublications.matiereId))
    .where(eq(lmsPublications.id, publicationId))
    .limit(1);
  if (!ligne) return;
  const { pub } = ligne;
  const [lesClasses, lesCohortes, dejaAnnoncee] = await Promise.all([
    ctx.base.select({ id: lmsPublicationsClasses.classeId }).from(lmsPublicationsClasses).where(eq(lmsPublicationsClasses.publicationId, publicationId)),
    ctx.base.select({ id: lmsPublicationsCohortes.cohorteId }).from(lmsPublicationsCohortes).where(eq(lmsPublicationsCohortes.publicationId, publicationId)),
    ctx.base.select({ id: lmsAnnonces.id }).from(lmsAnnonces).where(eq(lmsAnnonces.publicationId, publicationId)).limit(1)
  ]);
  const classes = lesClasses.map((c) => c.id);
  const cohortesVisees = lesCohortes.map((k) => k.id);
  if (!dejaAnnoncee.length && (classes.length || cohortesVisees.length)) {
    await emettre(ctx.base, {
      auteur: pub.auteur,
      annee: pub.annee,
      origine: 'publication',
      publicationId,
      matiereId: pub.matiereId,
      classes,
      cohortes: cohortesVisees,
      personnes: []
    });
  }

  const sujet = `${ligne.matiere} — ${pub.titre}`;
  const corps = (lien: string) => [`${ligne.categorie} · ${ligne.matiere}`, pub.titre, pub.description ?? '', lien].filter(Boolean).join('\n\n');
  await envoyerAvis(ctx, pub.auteur, publicationId, sujet, corps);

  // Les activités : leurs membres et animateurs que les classes n'ont pas déjà prévenus.
  if (cohortesVisees.length) {
    const parClasse = new Set([...(await elevesDesClasses(ctx.base, classes)).values()].flat().map((a) => a.toLowerCase()));
    const adresses = (await adressesDuPublic(ctx.base, { classes: [], cohortes: cohortesVisees, personnes: [] })).filter(
      (a) => !parClasse.has(a) && a !== pub.auteur.toLowerCase()
    );
    if (adresses.length) {
      const lien = lienDAvis(`${ctx.origine}/lms/activite/${cohortesVisees[0]}/p/${publicationId}`);
      await expedierCourrier(ctx.creds, { destinataire: pub.auteur, copiesCachees: adresses, sujet, corps: corps(lien), lien });
    }
  }
}

/**
 * **La notification d'une publication** (0.04.8) : à ses élèves seuls — ceux
 * des classes visées, chacun vers le cours de sa classe ; ceux des activités
 * visées, vers l'activité. Une fois par publication.
 */
export async function notifierLaPublication(base: Contexte['base'], publicationId: string): Promise<void> {
  if (await dejaNotifie(`publication:${publicationId}:`)) return;
  const [ligne] = await base
    .select({ pub: lmsPublications, categorie: lmsCategories.nom, matiere: matieres.nom })
    .from(lmsPublications)
    .innerJoin(lmsCategories, eq(lmsCategories.id, lmsPublications.categorieId))
    .innerJoin(matieres, eq(matieres.id, lmsPublications.matiereId))
    .where(eq(lmsPublications.id, publicationId))
    .limit(1);
  if (!ligne) return;
  const { pub } = ligne;
  const [lesClasses, lesCohortes] = await Promise.all([
    base.select({ id: lmsPublicationsClasses.classeId }).from(lmsPublicationsClasses).where(eq(lmsPublicationsClasses.publicationId, publicationId)),
    base.select({ id: lmsPublicationsCohortes.cohorteId }).from(lmsPublicationsCohortes).where(eq(lmsPublicationsCohortes.publicationId, publicationId))
  ]);
  const notification = { titre: `${ligne.matiere} · ${ligne.categorie}`, texte: pub.titre };
  const dejaVises = new Set<string>();
  for (const { id: classeId } of lesClasses) {
    const eleves = (await elevesDuPublic(base, { classes: [classeId] })).filter((a) => !dejaVises.has(a));
    eleves.forEach((a) => dejaVises.add(a));
    await notifierLesEleves(eleves, { ...notification, lien: `/lms/cours/${classeId}/${pub.matiereId}/p/${publicationId}` }, `publication:${publicationId}:${classeId}`, { auteur: pub.auteur, uneFois: false });
  }
  if (lesCohortes.length) {
    const eleves = (await elevesDuPublic(base, { cohortes: lesCohortes.map((k) => k.id) })).filter((a) => !dejaVises.has(a));
    await notifierLesEleves(eleves, { ...notification, lien: `/lms/activite/${lesCohortes[0].id}/p/${publicationId}` }, `publication:${publicationId}:activite`, { auteur: pub.auteur, uneFois: false });
  }
}

// ---------------------------------------------------------------- visibilité

/**
 * **Rend une publication visible** : le partage de lecture, la date, l'avis.
 * Les pièces qui ont leur heure à elles restent dans `À venir`.
 */
export async function rendreVisible(ctx: Contexte, publicationId: string): Promise<string[]> {
  const inconnues = await appliquerLePartage(ctx, publicationId, true);
  await ctx.base
    .update(lmsPublications)
    .set({ publieeLe: new Date(), echec: null })
    .where(eq(lmsPublications.id, publicationId));
  // Son quiz s'ouvre avec elle (0.68.4).
  await rendreLeQuizVisible(ctx.base, publicationId);

  const [pub] = await ctx.base.select({ prevenir: lmsPublications.prevenir }).from(lmsPublications).where(eq(lmsPublications.id, publicationId)).limit(1);
  if (pub?.prevenir) {
    await avisDePublication(ctx, publicationId).catch((error) =>
      logger.warn('LMS : l’avis de publication n’est pas parti', { error: error instanceof Error ? error.message : 'inconnu' })
    );
  }
  // Les élèves visés sont notifiés, « Prévenir » coché ou non (0.04.8) : le courrier reste le choix de l'auteur.
  await notifierLaPublication(ctx.base, publicationId);
  return inconnues;
}

/** Une pièce en attente rejoint le dossier de sa publication. */
export async function revelerPiece(ctx: Contexte, pieceId: string): Promise<void> {
  const [ligne] = await ctx.base
    .select({ piece: lmsPieces, dossier: lmsPublications.dossier, compte: lmsPublications.compte })
    .from(lmsPieces)
    .innerJoin(lmsPublications, eq(lmsPublications.id, lmsPieces.publicationId))
    .where(eq(lmsPieces.id, pieceId))
    .limit(1);
  if (!ligne?.dossier) return;
  await modifier(ctx.creds, ligne.compte ?? ctx.lmsId, { [ligne.piece.noeud]: { parentId: ligne.dossier } });
  await ctx.base.update(lmsPieces).set({ publieeLe: new Date() }).where(eq(lmsPieces.id, pieceId));
  // Partie, elle efface l'échec qu'un tour précédent avait écrit sur sa publication (0.20.5).
  await ctx.base.update(lmsPublications).set({ echec: null }).where(eq(lmsPublications.id, ligne.piece.publicationId));
}

// ---------------------------------------------------------------- création

/** Une pièce attend si elle a son heure, et qu'elle tombe après celle de la publication. */
export function pieceEnAttente(piece: { programmeePour: string | null }, heurePublication: string): boolean {
  return !!piece.programmeePour && piece.programmeePour.slice(0, 16) > heurePublication.slice(0, 16);
}

async function attenteDe(ctx: Contexte, noeuds: Awaited<ReturnType<typeof tousLesNoeuds>>, racine: string, publicationId: string) {
  const aVenir = await dossierEnfant(ctx.creds, ctx.lmsId, noeuds, racine, DOSSIER_A_VENIR);
  return dossierEnfant(ctx.creds, ctx.lmsId, noeuds, aVenir, publicationId);
}

/**
 * Pose des pièces : celles qui attendent dans `À venir`, les autres dans le
 * dossier de la publication. Rend les lignes à écrire en base.
 */
async function poserLesPieces(
  ctx: Contexte,
  racine: string,
  dossier: string,
  publicationId: string,
  pieces: PieceEntree[],
  heurePublication: string,
  rangDepart: number,
  partage?: Record<string, Droits>
) {
  const noeuds = await tousLesNoeuds(ctx.creds, ctx.lmsId);
  const lignes: Array<typeof lmsPieces.$inferInsert> = [];
  const enAttente = pieces.some((p) => pieceEnAttente(p, heurePublication));
  const attente = enAttente ? await attenteDe(ctx, noeuds, racine, publicationId) : null;

  // Une pièce, puis ses compagnons, au même endroit et à la même heure.
  const aPoser = pieces.flatMap((p, i) => [
    { piece: p, fichier: p as { blobId: string; nom: string; type: string }, rang: rangDepart + i, compagnon: false },
    ...(p.compagnons ?? []).map((c) => ({ piece: p, fichier: c, rang: rangDepart + i, compagnon: true }))
  ]);
  const creations = aPoser.map(({ piece, fichier }) => {
    const parent = pieceEnAttente(piece, heurePublication) ? (attente as string) : dossier;
    const nom = nomLibre(noeuds, parent, fichier.nom);
    noeuds.push({ id: `tmp-${nom}`, name: nom, parentId: parent });
    return { name: nom, parentId: parent, blobId: fichier.blobId, type: fichier.type, shareWith: partage };
  });

  const ids = await creer(ctx.creds, ctx.lmsId, creations);
  let document: string | null = null;
  aPoser.forEach(({ piece, rang, compagnon }, i) => {
    const attend = pieceEnAttente(piece, heurePublication);
    const id = crypto.randomUUID();
    if (!compagnon) document = id;
    lignes.push({
      id,
      publicationId,
      noeud: ids[i],
      rang,
      programmeePour: attend ? (piece.programmeePour as string) : null,
      publieeLe: null,
      rattacheeA: compagnon ? document : null
    });
  });
  return lignes;
}

/**
 * **Crée une publication.** Le dossier et les pièces d'abord — c'est Stalwart
 * qui dit si l'auteur a le droit d'écrire là —, la base ensuite.
 *
 * `maintenant` est l'heure murale du centre : une publication sans heure est
 * visible aussitôt.
 */
export async function creerPublication(
  ctx: Contexte,
  auteur: string,
  entree: EntreePublication,
  maintenant: string
): Promise<{ id: string; inconnues: string[] }> {
  // **Chez son auteur** (0.42, lot 10.4 ; FOUNDATIONS, 8 nov.) : le dossier d'une publication de cours vit
  // dans *Mes publications* de son compte ; celui d'un espace commun reste à l'équipe, dans `lms`.
  const chezLui = !entree.espace;
  if (chezLui) ctx = { ...ctx, lmsId: await compteDeSesFichiers(ctx.creds) };
  const racine = chezLui ? await mesPublications(ctx) : await dossierRacine(ctx.base, cleDeLEspace(entree.espace as string));
  if (!racine) throw new PublicationRefusee('Le dossier n’est pas encore préparé.', 'dossier_absent');

  const [[categorie], [matiere]] = await Promise.all([
    ctx.base.select({ nom: lmsCategories.nom }).from(lmsCategories).where(eq(lmsCategories.id, entree.categorieId)).limit(1),
    ctx.base.select({ nomCourt: matieres.nomCourt }).from(matieres).where(eq(matieres.id, entree.matiereId)).limit(1)
  ]);
  if (!categorie) throw new PublicationRefusee('Catégorie inconnue.', 'categorie_inconnue');
  if (!matiere) throw new PublicationRefusee('Matière inconnue.', 'matiere_inconnue');

  // Le quota du socle (0.10.4, lot 3) : refusée entière, avant le premier dossier.
  await exigerLaPlaceDesPieces(ctx.creds, ctx.base, blobsDesPieces(entree.pieces), ctx.lmsId);

  const noeuds = await tousLesNoeuds(ctx.creds, ctx.lmsId);
  const parentMatiere = entree.espace ? racine : await dossierEnfant(ctx.creds, ctx.lmsId, noeuds, racine, matiere.nomCourt);
  const parent = await dossierEnfant(ctx.creds, ctx.lmsId, noeuds, parentMatiere, categorie.nom);
  const [dossier] = await creer(ctx.creds, ctx.lmsId, [{ name: nomLibre(noeuds, parent, entree.titre), parentId: parent }]);

  const id = crypto.randomUUID();
  const heurePublication = entree.programmeePour ?? maintenant;

  let pieces: Awaited<ReturnType<typeof poserLesPieces>> = [];
  try {
    pieces = await poserLesPieces(ctx, racine, dossier, id, entree.pieces, heurePublication, 0);

    await ctx.base.transaction(async (tx) => {
      await tx.insert(lmsPublications).values({
        id,
        auteur: auteur.toLowerCase(),
        annee: entree.annee,
        matiereId: entree.matiereId,
        categorieId: entree.categorieId,
        titre: entree.titre,
        description: entree.description,
        espace: entree.espace,
        dossier,
        compte: chezLui ? ctx.lmsId : null,
        programmeePour: entree.programmeePour,
        prevenir: entree.prevenir,
        directionAccede: entree.directionAccede,
        solutions: entree.solutions
      });
      if (entree.classeIds.length) {
        await tx.insert(lmsPublicationsClasses).values(entree.classeIds.map((classeId) => ({ publicationId: id, classeId })));
      }
      if (entree.cohorteIds.length) {
        await tx.insert(lmsPublicationsCohortes).values(entree.cohorteIds.map((cohorteId) => ({ publicationId: id, cohorteId })));
      }
      if (pieces.length) await tx.insert(lmsPieces).values(pieces);
      if (entree.quizDejaPublie) {
        await tx.update(lmsPublications).set({ formulaireId: entree.quizDejaPublie.formulaireId, quizDocument: entree.quizDejaPublie.document }).where(eq(lmsPublications.id, id));
      }
      if (entree.quiz) {
        await poserLeQuiz(tx, id, { quiz: entree.quiz.corps, document: entree.quiz.document, fuseau: entree.quiz.fuseau, auteur, annee: entree.annee, matiereId: entree.matiereId, classeIds: entree.classeIds, cohorteIds: entree.cohorteIds });
      }
      if (entree.droits.length) {
        await tx.insert(lmsDroits).values(
          entree.droits.map((d) => ({ publicationId: id, adresse: d.adresse.toLowerCase(), acces: d.acces }))
        );
      }
    });
  } catch (error) {
    // Rien en base : le dossier ne doit pas rester orphelin.
    await supprimer(ctx.creds, ctx.lmsId, [dossier]).catch(() => undefined);
    throw error;
  }

  let inconnues: string[];
  try {
    // Posées avant la ligne, les pièces ont recopié le partage de la catégorie, qui ignore les
    // co-auteurs et l'auteur d'un espace : elles reçoivent celui de la publication (0.42, lot 5).
    const [ligne] = await ctx.base.select().from(lmsPublications).where(eq(lmsPublications.id, id)).limit(1);
    const posees = pieces.map((p) => p.noeud).filter((n): n is string => !!n);
    if (ligne && posees.length) {
      const { shareWith: desPieces } = await partageDe(ctx, ligne, false);
      await modifier(ctx.creds, ctx.lmsId, Object.fromEntries(posees.map((n) => [n, { shareWith: desPieces }])));
    }
    if (entree.quizDejaPublie) {
      // Sans avis : les élèves l'avaient déjà ; elle paraît à la date du quiz.
      inconnues = await appliquerLePartage(ctx, id, true);
      await ctx.base.update(lmsPublications).set({ publieeLe: entree.quizDejaPublie.publieeLe }).where(eq(lmsPublications.id, id));
    } else inconnues = entree.programmeePour ? await appliquerLePartage(ctx, id, false) : await rendreVisible(ctx, id);
  } catch (error) {
    // Trop de destinataires : rien ne se publie à moitié — ni ligne, ni dossier.
    if (error instanceof PublicationRefusee && error.code === 'trop_de_destinataires') {
      await ctx.base.delete(lmsPublications).where(eq(lmsPublications.id, id));
      await supprimer(ctx.creds, ctx.lmsId, [dossier]).catch(() => undefined);
    }
    throw error;
  }
  return { id, inconnues };
}

/** Ajoute des pièces à une publication existante. */
export async function ajouterPieces(
  ctx: Contexte,
  publicationId: string,
  pieces: PieceEntree[],
  maintenant: string
): Promise<void> {
  const [pub] = await ctx.base.select().from(lmsPublications).where(eq(lmsPublications.id, publicationId)).limit(1);
  if (!pub?.dossier) throw new PublicationRefusee('Publication introuvable.', 'introuvable');
  ctx = surSonCompte(ctx, pub);
  // Chez l'auteur, `À venir` se range à côté du dossier, hors de ce qui est partagé.
  const racine = pub.compte
    ? ((await lireNoeuds(ctx.creds, ctx.lmsId, [pub.dossier]))[0]?.parentId ?? null)
    : await dossierRacine(ctx.base, pub.espace ? cleDeLEspace(pub.espace) : cleDuProfesseur(pub.auteur));
  if (!racine) throw new PublicationRefusee('Le dossier n’est pas encore préparé.', 'dossier_absent');

  // Le quota de qui dépose (0.10.4, lot 3), toutes les pièces ensemble.
  await exigerLaPlaceDesPieces(ctx.creds, ctx.base, blobsDesPieces(pieces), ctx.lmsId);

  const existantes = await ctx.base.select({ rang: lmsPieces.rang }).from(lmsPieces).where(eq(lmsPieces.publicationId, publicationId));
  const rang = existantes.reduce((m, p) => Math.max(m, p.rang + 1), 0);
  const heure = pub.publieeLe ? maintenant : (pub.programmeePour ?? maintenant);
  // Posée sans partage, une pièce recopierait les lecteurs du dossier, et les
  // garderait après un retrait : Stalwart copie le partage du parent à la
  // création, et ses droits sont les siens plus ceux du parent immédiat
  // (mesuré le 27 sept., journal 0.20.1). Les lecteurs ne vivent que sur le
  // dossier ; la pièce porte le titulaire et l'écriture.
  const { shareWith } = await partageDe(ctx, pub, false);
  const lignes = await poserLesPieces(ctx, racine, pub.dossier, publicationId, pieces, heure, rang, shareWith);
  if (lignes.length) await ctx.base.insert(lmsPieces).values(lignes);
  await ctx.base.update(lmsPublications).set({ modifieeLe: new Date() }).where(eq(lmsPublications.id, publicationId));
}

/** Retire une pièce : ses fichiers — compagnons compris — et ses lignes. */
export async function retirerPiece(ctx: Contexte, pieceId: string): Promise<void> {
  const [piece] = await ctx.base.select().from(lmsPieces).where(eq(lmsPieces.id, pieceId)).limit(1);
  if (!piece) return;
  const [sienne] = await ctx.base.select({ compte: lmsPublications.compte }).from(lmsPublications).where(eq(lmsPublications.id, piece.publicationId)).limit(1);
  ctx = surSonCompte(ctx, sienne ?? {});
  const compagnons = await ctx.base.select({ noeud: lmsPieces.noeud }).from(lmsPieces).where(eq(lmsPieces.rattacheeA, pieceId));
  // Un refus garde les lignes : les fichiers ne restent pas orphelins dans Files.
  await supprimer(ctx.creds, ctx.lmsId, [piece.noeud, ...compagnons.map((c) => c.noeud)]);
  // Les lignes des compagnons suivent la sienne (`ON DELETE CASCADE`).
  await ctx.base.delete(lmsPieces).where(eq(lmsPieces.id, pieceId));
  const [pub] = await ctx.base
    .update(lmsPublications)
    .set({ modifieeLe: new Date() })
    .where(eq(lmsPublications.id, piece.publicationId))
    .returning({ auteur: lmsPublications.auteur });
  // La place change pour qui retire, et pour l'auteur dont le dossier perd la pièce (0.10.4).
  await Promise.all([ctx.creds.username, pub?.auteur].filter((a): a is string => !!a).map((a) => marquerARefaire(ctx.base, a)));
}

/**
 * **Supprime une publication** (0.20.2) : elle disparaît des listes, sa
 * discussion avec elle. Son dossier reste à son auteur — ou à son espace —,
 * avec toutes ses pièces : celles qui attendaient leur heure y sont
 * ramenées, et plus personne d'autre ne le lit ni ne l'écrit. Chacun
 * supprime ses fichiers dans Files s'il le veut.
 */
/**
 * **Une publication que son auteur a retirée dans Files** (0.42, lot 9 ;
 * FOUNDATIONS, 8 nov.) : son dossier n'est plus, elle quitte le LMS, et la
 * plateforme n'en garde rien — ni corbeille, ni fil.
 */
export async function oublierLaPublication(base: Base, publicationId: string): Promise<void> {
  await base.transaction(async (tx) => {
    await tx.delete(fils).where(and(eq(fils.nature, 'publication'), eq(fils.objetId, publicationId)));
    await tx.delete(lmsPublications).where(eq(lmsPublications.id, publicationId));
  });
}

export async function supprimerPublication(ctx: Contexte, publicationId: string): Promise<void> {
  const [pub] = await ctx.base.select().from(lmsPublications).where(eq(lmsPublications.id, publicationId)).limit(1);
  if (!pub) return;
  ctx = surSonCompte(ctx, pub);

  if (pub.dossier) {
    const pieces = await ctx.base.select({ noeud: lmsPieces.noeud }).from(lmsPieces).where(eq(lmsPieces.publicationId, publicationId));
    const noeuds = await tousLesNoeuds(ctx.creds, ctx.lmsId);
    const proprietaires = [pub.auteur.toLowerCase(), ...(pub.espace ? [`${pub.espace}@${ctx.domaine}`] : [])];
    const ids = await principaux(ctx.creds, proprietaires);
    const aLui = Object.fromEntries(proprietaires.map((a) => ids.get(a)).filter((id): id is string => !!id).map((id) => [id, TOUT]));
    if (!Object.keys(aLui).length) throw new PublicationRefusee('Le titulaire de la publication est introuvable dans l’annuaire.', 'titulaire_inconnu');

    // Le dossier et chaque pièce — une pièce ajoutée porte ses propres lecteurs — à l'auteur seul ;
    // les pièces qui attendaient leur heure, ramenées dans le dossier.
    const changements: Parameters<typeof modifier>[2] = { [pub.dossier]: { shareWith: aLui } };
    const enAttente = new Set<string>();
    for (const { noeud } of pieces) {
      const n = noeuds.find((x) => x.id === noeud);
      if (!n) continue;
      if (n.parentId !== pub.dossier && n.parentId) enAttente.add(n.parentId);
      changements[noeud] = n.parentId !== pub.dossier ? { shareWith: aLui, parentId: pub.dossier, name: nomLibre(noeuds, pub.dossier, n.name) } : { shareWith: aLui };
    }
    await modifier(ctx.creds, ctx.lmsId, changements);
    // `À venir/<publication>`, vidé.
    const vides = [...enAttente].filter((id) => noeuds.find((x) => x.id === id)?.name === publicationId);
    if (vides.length) await supprimer(ctx.creds, ctx.lmsId, vides);
  }

  await ctx.base.transaction(async (tx) => {
    // La corbeille d'abord, trente jours (0.42, lot 8) : ce qu'elle est en base, fil compris.
    await mettreALaCorbeille(tx, pub);
    // Son quiz se retire ; ses copies restent, et il revient avec elle (0.68.4).
    await retirerLeQuiz(tx, pub.formulaireId);
    // Les fils n'ont pas de clé vers leur objet ; leurs messages suivent le fil.
    await tx.delete(fils).where(and(eq(fils.nature, 'publication'), eq(fils.objetId, publicationId)));
    // Classes, cohortes, droits et pièces suivent la publication.
    await tx.delete(lmsPublications).where(eq(lmsPublications.id, publicationId));
  });
}

export interface Modification {
  titre?: string;
  description?: string | null;
  categorieId?: string;
  programmeePour?: string | null;
  prevenir?: boolean;
  directionAccede?: boolean;
  solutions?: boolean;
  classeIds?: string[];
  droits?: DroitEntree[];
}

/** Modifie une publication ; le partage suit ce qui a changé. */
export async function modifierPublication(ctx: Contexte, publicationId: string, m: Modification): Promise<string[]> {
  const [pub] = await ctx.base.select().from(lmsPublications).where(eq(lmsPublications.id, publicationId)).limit(1);
  if (!pub?.dossier) throw new PublicationRefusee('Publication introuvable.', 'introuvable');
  ctx = surSonCompte(ctx, pub);

  if (m.titre && m.titre !== pub.titre) {
    const noeuds = await tousLesNoeuds(ctx.creds, ctx.lmsId);
    const moi = noeuds.find((n) => n.id === pub.dossier);
    if (moi?.parentId) await modifier(ctx.creds, ctx.lmsId, { [pub.dossier]: { name: nomLibre(noeuds, moi.parentId, m.titre) } });
  }

  if (m.categorieId && m.categorieId !== pub.categorieId) {
    const [categorie] = await ctx.base.select({ nom: lmsCategories.nom }).from(lmsCategories).where(eq(lmsCategories.id, m.categorieId)).limit(1);
    if (!categorie) throw new PublicationRefusee('Catégorie inconnue.', 'categorie_inconnue');
    const noeuds = await tousLesNoeuds(ctx.creds, ctx.lmsId);
    const categorieActuelle = noeuds.find((n) => n.id === pub.dossier)?.parentId;
    const parentMatiere = noeuds.find((n) => n.id === categorieActuelle)?.parentId;
    if (parentMatiere) {
      const cible = await dossierEnfant(ctx.creds, ctx.lmsId, noeuds, parentMatiere, categorie.nom);
      await modifier(ctx.creds, ctx.lmsId, { [pub.dossier]: { parentId: cible } });
    }
  }

  await ctx.base.transaction(async (tx) => {
    await tx
      .update(lmsPublications)
      .set({
        ...(m.titre !== undefined ? { titre: m.titre } : {}),
        ...(m.description !== undefined ? { description: m.description } : {}),
        ...(m.categorieId !== undefined ? { categorieId: m.categorieId } : {}),
        ...(m.prevenir !== undefined ? { prevenir: m.prevenir } : {}),
        ...(m.directionAccede !== undefined ? { directionAccede: m.directionAccede } : {}),
        ...(m.solutions !== undefined ? { solutions: m.solutions } : {}),
        ...(m.programmeePour !== undefined && !pub.publieeLe ? { programmeePour: m.programmeePour, echec: null } : {}),
        modifieeLe: new Date()
      })
      .where(eq(lmsPublications.id, publicationId));
    if (m.classeIds) {
      await tx.delete(lmsPublicationsClasses).where(eq(lmsPublicationsClasses.publicationId, publicationId));
      if (m.classeIds.length) {
        await tx.insert(lmsPublicationsClasses).values(m.classeIds.map((classeId) => ({ publicationId, classeId })));
      }
      await suivreLePublic(tx, publicationId);
    }
    if (m.droits) {
      await tx.delete(lmsDroits).where(eq(lmsDroits.publicationId, publicationId));
      if (m.droits.length) {
        await tx.insert(lmsDroits).values(m.droits.map((d) => ({ publicationId, adresse: d.adresse.toLowerCase(), acces: d.acces })));
      }
    }
  });

  const visible = !!pub.publieeLe && !pub.retireeLe;
  // Programmée sans heure désormais : elle part maintenant.
  if (!pub.publieeLe && m.programmeePour === null) return rendreVisible(ctx, publicationId);
  const direction = m.directionAccede !== undefined && m.directionAccede !== pub.directionAccede;
  if (m.classeIds || m.droits || direction) return appliquerLePartage(ctx, publicationId, visible);
  return [];
}

// ---------------------------------------------------------------- lecture

export interface PieceLue {
  id: string;
  noeud: string;
  rang: number;
  programmeePour: string | null;
  enAttente: boolean;
  /** La pièce qu'accompagne celle-ci (0.32.4) ; nul : une pièce ordinaire. */
  rattacheeA: string | null;
}

export async function piecesDe(base: Base, publicationIds: string[]): Promise<Map<string, PieceLue[]>> {
  const parPublication = new Map<string, PieceLue[]>();
  if (publicationIds.length === 0) return parPublication;
  const lignes = await base
    .select()
    .from(lmsPieces)
    .where(inArray(lmsPieces.publicationId, publicationIds))
    .orderBy(asc(lmsPieces.rang));
  for (const p of lignes) {
    parPublication.set(p.publicationId, [
      ...(parPublication.get(p.publicationId) ?? []),
      { id: p.id, noeud: p.noeud, rang: p.rang, programmeePour: p.programmeePour, enAttente: !!p.programmeePour && !p.publieeLe, rattacheeA: p.rattacheeA }
    ]);
  }
  return parPublication;
}

/** Les publications visibles et non retirées : ce qu'un élève peut lire. */
export const estVisible = (p: { publieeLe: Date | null; retireeLe: Date | null }) => !!p.publieeLe && !p.retireeLe;

