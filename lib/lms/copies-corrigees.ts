/**
 * **Les copies corrigées d'une publication** (chantier 0.99, lot 5 ; Sadik,
 * 23 déc. 2026) — le relevé que chaque correcteur tient dans la publication
 * du devoir, en Espaces communs.
 *
 * Le correcteur voit les copies de son paquet, et elles seules — les
 * copies sont brassées entre les classes. Il y reporte ses rectifications,
 * question par question, puis livre lui-même son relevé (xlsx) à
 * l'administration et rend les copies. Rien ne s'écrit dans les notes.
 *
 * **Le dépôt** (lot 6) : les correcteurs importent leurs scans dans la
 * publication ; chacun est allégé, puis rangé dans le dossier `Copies` de la
 * publication, commun à tous — il hérite du partage de l'espace. Qui dépose
 * un scan en est le correcteur. La copie corrigée vient à côté du scan.
 *
 * Tout se lit avec la session du professeur : l'espace commun lui ouvre le
 * dossier de la publication. **Tout s'écrit par le compte des tâches**,
 * membre du compte `lms` : un blob téléversé avec la session d'une personne
 * va dans *son* compte, et `lms` ne peut pas le référencer (« You do not
 * have access to blobId », 6 nov. et 23 déc.).
 */
import { and, asc, eq, inArray, isNull, ne } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { classes, copiesCorrigees, copiesDeposees, inscriptions, personnes } from '@/db/schema';
import { creer, dossierEnfant, lireNoeuds, nomLibre, nomPourLeDrive, sousArbre, supprimer } from '@/lib/lms/fichiers';
import { downloadFileBlob, uploadFileBlob } from '@/lib/wopi/files';
import { optimiserLePdf } from '@/lib/lms/optimiser-pdf';
import { exigerLeBudget } from '@/lib/lms/budget-des-copies';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';
import { copieDuReleve, pointsSaisis, type CopieDuReleve } from '@/lib/lms/releve-des-copies';

type Base = ReturnType<typeof baseSis>;

export class CopieRefusee extends Error {
  constructor(readonly code: 'copie_inconnue' | 'question_inconnue' | 'points_invalides' | 'copie_perdue' | 'nom_invalide' | 'deja_corrigee' | 'budget_epuise' | 'sans_dossier' | 'envoi_tronque' | 'trop_d_envois' | 'remplacement_en_attente') {
    super(code);
  }
}

/** La personne derrière une adresse : le correcteur, s'il en est un. */
export async function personneDe(base: Base, adresse: string): Promise<{ id: string; nom: string } | null> {
  const [p] = await base.select({ id: personnes.id, nom: personnes.nom }).from(personnes).where(eq(personnes.email, adresse.toLowerCase())).limit(1);
  return p ?? null;
}

/** Le paquet d'un correcteur sur une publication, rangé par nom. */
/**
 * Le paquet d'un correcteur sur une publication, rangé par nom. Avec `lire`
 * (sa session), chaque PDF se vérifie dans le Drive : un fichier supprimé —
 * par l'administrateur, ou à la main dans Files — se dit indisponible.
 */
export async function sesCopies(base: Base, publicationId: string, correcteurId: string, lire?: StalwartCredentials): Promise<CopieDuReleve[]> {
  const lignes = await base
    .select({ c: copiesCorrigees, identifiant: personnes.codeInscription, nom: personnes.nom, prenom: personnes.prenom })
    .from(copiesCorrigees)
    .innerJoin(personnes, eq(personnes.id, copiesCorrigees.personneId))
    .where(and(eq(copiesCorrigees.publicationId, publicationId), eq(copiesCorrigees.correcteurId, correcteurId)))
    .orderBy(asc(personnes.nom), asc(personnes.prenom));
  if (!lignes.length) return [];
  const lesClasses = await base
    .select({ personneId: inscriptions.personneId, classe: classes.nom })
    .from(inscriptions)
    .innerJoin(classes, eq(classes.id, inscriptions.classeId))
    .where(inArray(inscriptions.personneId, lignes.map((l) => l.c.personneId)));
  const classeDe = new Map(lesClasses.map((c) => [c.personneId, c.classe]));
  const presents = lire ? await noeudsPresents(lire, lignes.filter((l) => !l.c.supprimeLe).map((l) => ({ compte: l.c.compte, noeud: l.c.noeud }))) : null;
  return lignes.map(({ c, identifiant, nom, prenom }) =>
    copieDuReleve({
      id: c.id,
      identifiant,
      nom,
      prenom,
      classe: classeDe.get(c.personneId) ?? null,
      points: c.points,
      rectifications: c.rectifications,
      aVerifier: c.aVerifier,
      disponible: !c.supprimeLe && (presents?.has(c.noeud) ?? true)
    })
  );
}

/** Les nœuds encore là, compte par compte ; une lecture qui échoue ne dit rien d'absent. */
async function noeudsPresents(creds: StalwartCredentials, liste: Array<{ compte: string; noeud: string }>): Promise<Set<string> | null> {
  const parCompte = new Map<string, string[]>();
  for (const l of liste) parCompte.set(l.compte, [...(parCompte.get(l.compte) ?? []), l.noeud]);
  try {
    const lus = await Promise.all([...parCompte].map(([compte, ids]) => lireNoeuds(creds, compte, ids)));
    return new Set(lus.flat().filter((n) => n.blobId).map((n) => n.id));
  } catch {
    return null;
  }
}

async function saCopie(base: Base, publicationId: string, correcteurId: string, id: string) {
  const [c] = await base
    .select()
    .from(copiesCorrigees)
    .where(and(eq(copiesCorrigees.id, id), eq(copiesCorrigees.publicationId, publicationId), eq(copiesCorrigees.correcteurId, correcteurId)));
  if (!c) throw new CopieRefusee('copie_inconnue');
  return c;
}

/** **Reporter une rectification** sur une question ; vide, la question revient à la proposition. */
export async function rectifier(base: Base, publicationId: string, correcteurId: string, id: string, question: unknown, brute: unknown): Promise<void> {
  const c = await saCopie(base, publicationId, correcteurId, id);
  const q = c.points.find((p) => p.question === question);
  if (!q) throw new CopieRefusee('question_inconnue');
  const points = pointsSaisis(brute, q.bareme);
  if (points === undefined) throw new CopieRefusee('points_invalides');
  const { [q.question]: _, ...autres } = c.rectifications;
  const rectifications = points === null || points === q.points ? autres : { ...autres, [q.question]: points };
  await base.update(copiesCorrigees).set({ rectifications }).where(eq(copiesCorrigees.id, id));
}

/** Le PDF corrigé d'une copie du paquet, lu dans les Files du correcteur, avec sa session. */
export async function lireLaCopie(base: Base, publicationId: string, correcteurId: string, creds: StalwartCredentials, id: string): Promise<{ nom: string; octets: Uint8Array }> {
  const c = await saCopie(base, publicationId, correcteurId, id);
  if (c.supprimeLe) throw new CopieRefusee('copie_perdue');
  const [n] = await lireNoeuds(creds, c.compte, [c.noeud]);
  if (!n?.blobId) throw new CopieRefusee('copie_perdue');
  const r = await downloadFileBlob(creds, c.compte, n.blobId, n.name, 'application/pdf');
  if (!r.ok) throw new CopieRefusee('copie_perdue');
  return { nom: n.name, octets: new Uint8Array(await r.arrayBuffer()) };
}

// ---------------------------------------------------------------- le dépôt

/** Le dossier commun des scans d'une publication. */
export const DOSSIER_DES_COPIES = 'Copies';
export const SUFFIXE_CORRIGE = '_corrige.pdf';

export interface PublicationDuDepot {
  id: string;
  dossier: string | null;
  /** Le compte `lms`, où vit le dossier d'une publication d'espace commun. */
  compte: string;
  /** Les droits du compte des tâches, qui écrit dans `lms`. */
  ecrire: StalwartCredentials;
}

export interface Depot {
  id: string;
  nom: string;
  octetsRecus: number;
  octets: number;
  /** Le scan est encore dans `Copies`. */
  disponible: boolean;
  /** La copie corrigée qu'il remplace (lot 10), ou `null`. */
  remplace: string | null;
}

/** Les scans d'un correcteur qui attendent encore leur correction ; ceux que l'administrateur a supprimés n'y sont plus. */
export async function sesDepots(base: Base, publicationId: string, correcteurId: string, lire?: StalwartCredentials): Promise<Depot[]> {
  const [deposes, corriges] = await Promise.all([
    base
      .select({ id: copiesDeposees.id, nom: copiesDeposees.nom, octetsRecus: copiesDeposees.octetsRecus, octets: copiesDeposees.octets, noeud: copiesDeposees.noeud, compte: copiesDeposees.compte, remplace: copiesDeposees.remplace })
      .from(copiesDeposees)
      .where(and(eq(copiesDeposees.publicationId, publicationId), eq(copiesDeposees.correcteurId, correcteurId), isNull(copiesDeposees.supprimeLe)))
      .orderBy(asc(copiesDeposees.nom)),
    base.select({ scan: copiesCorrigees.scan }).from(copiesCorrigees).where(eq(copiesCorrigees.publicationId, publicationId))
  ]);
  const faits = new Set(corriges.map((c) => c.scan));
  const attente = deposes.filter((d) => !faits.has(d.noeud));
  const presents = lire && attente.length ? await noeudsPresents(lire, attente) : null;
  return attente.map(({ noeud, compte: _, ...d }) => ({ ...d, disponible: presents?.has(noeud) ?? true }));
}

/** Un nom de scan : un PDF, qui ne se confond pas avec une copie corrigée. */
export function nomDuScan(brut: string): string | null {
  const nom = nomPourLeDrive(brut.trim().replace(/[\\/]+/g, ' ')).trim();
  if (!/\.pdf$/i.test(nom) || nom.length > 200 || nom.toLowerCase().endsWith(SUFFIXE_CORRIGE)) return null;
  return nom;
}

/**
 * **Déposer un scan** : allégé, rangé dans `Copies`, à son correcteur. Un nom
 * déjà pris reçoit un numéro (`Scan (2).pdf`) : les applications de scan
 * nomment toutes leurs pages pareil, et rien ne s'écrase. Un scan à refaire
 * se retire, puis se redépose ; celui d'une copie déjà corrigée se dépose
 * sur elle (`remplace`, lot 10), et la tâche la recorrige à sa place.
 */
export async function deposer(
  base: Base,
  pub: PublicationDuDepot,
  correcteurId: string,
  brut: string,
  recus: Uint8Array,
  remplace: string | null = null
): Promise<Depot> {
  const voulu = nomDuScan(brut);
  if (!voulu) throw new CopieRefusee('nom_invalide');
  if (!pub.dossier) throw new CopieRefusee('sans_dossier');
  if (remplace) {
    const c = await saCopie(base, pub.id, correcteurId, remplace);
    if (c.supprimeLe) throw new CopieRefusee('copie_perdue');
    if ((await remplacementsEnAttente(base, pub.id, c)).length) throw new CopieRefusee('remplacement_en_attente');
  }

  const creds = pub.ecrire;
  const octets = await optimiserLePdf(recus);
  await exigerLeBudget(base, octets.length);
  const noeuds = await sousArbre(creds, pub.compte, pub.dossier);
  const dossier = await dossierEnfant(creds, pub.compte, noeuds, pub.dossier, DOSSIER_DES_COPIES);
  const enBase = await base.select({ nom: copiesDeposees.nom }).from(copiesDeposees).where(eq(copiesDeposees.publicationId, pub.id));
  const nom = nomLibre([...noeuds, ...enBase.map((d, i) => ({ id: `base-${i}`, name: d.nom, parentId: dossier }))], dossier, voulu);

  // Stalwart borne les envois d'un compte par heure (`Jmap.uploadQuota`) : tous les dépôts passent par celui des tâches.
  const blob = await uploadFileBlob(creds, pub.compte, octets.buffer.slice(octets.byteOffset, octets.byteOffset + octets.byteLength) as ArrayBuffer, 'application/pdf').catch((e: unknown) => {
    throw (e as { status?: number }).status === 429 ? new CopieRefusee('trop_d_envois') : e;
  });
  if (blob.size !== octets.length) throw new CopieRefusee('envoi_tronque');
  const [noeud] = await creer(creds, pub.compte, [{ name: nom, parentId: dossier, blobId: blob.blobId, type: 'application/pdf' }]);

  const id = crypto.randomUUID();
  await base.insert(copiesDeposees).values({ id, publicationId: pub.id, correcteurId, compte: pub.compte, noeud, nom, octetsRecus: recus.length, octets: octets.length, remplace });
  return { id, nom, octetsRecus: recus.length, octets: octets.length, disponible: true, remplace };
}

/** Les scans déposés sur une copie corrigée, pas encore recorrigés : celui qu'elle porte est déjà fait. */
async function remplacementsEnAttente(base: Base, publicationId: string, c: { id: string; scan: string }) {
  return base
    .select({ id: copiesDeposees.id, noeud: copiesDeposees.noeud, compte: copiesDeposees.compte })
    .from(copiesDeposees)
    .where(and(eq(copiesDeposees.publicationId, publicationId), eq(copiesDeposees.remplace, c.id), ne(copiesDeposees.noeud, c.scan), isNull(copiesDeposees.supprimeLe)));
}

/**
 * **Retirer une copie corrigée** (lot 10) : son PDF, son scan rangé dans
 * `Originaux`, un scan qui l'attendait pour la remplacer, et sa ligne du
 * relevé avec ses rectifications. Le dépôt du scan reste, marqué : le
 * budget ne le compte plus.
 */
export async function retirerLaCopie(base: Base, pub: PublicationDuDepot, correcteurId: string, id: string): Promise<void> {
  const c = await saCopie(base, pub.id, correcteurId, id);
  const attente = await remplacementsEnAttente(base, pub.id, c);
  await supprimer(pub.ecrire, c.compte, [...new Set([c.noeud, c.scan, ...attente.map((d) => d.noeud)])]);
  if (attente.length) await base.delete(copiesDeposees).where(inArray(copiesDeposees.id, attente.map((d) => d.id)));
  await base
    .update(copiesDeposees)
    .set({ supprimeLe: new Date() })
    .where(and(eq(copiesDeposees.publicationId, pub.id), eq(copiesDeposees.noeud, c.scan), isNull(copiesDeposees.supprimeLe)));
  await base.delete(copiesCorrigees).where(eq(copiesCorrigees.id, c.id));
}

/** **Retirer un scan** qui n'est pas encore corrigé : de `Copies`, et de la liste. */
export async function retirerLeDepot(base: Base, pub: PublicationDuDepot, correcteurId: string, id: string): Promise<void> {
  const publicationId = pub.id;
  const [d] = await base
    .select()
    .from(copiesDeposees)
    .where(and(eq(copiesDeposees.id, id), eq(copiesDeposees.publicationId, publicationId), eq(copiesDeposees.correcteurId, correcteurId)));
  if (!d) throw new CopieRefusee('copie_inconnue');
  const [corrigee] = await base.select({ id: copiesCorrigees.id }).from(copiesCorrigees).where(and(eq(copiesCorrigees.publicationId, publicationId), eq(copiesCorrigees.scan, d.noeud)));
  if (corrigee) throw new CopieRefusee('deja_corrigee');
  await supprimer(pub.ecrire, d.compte, [d.noeud]);
  await base.delete(copiesDeposees).where(eq(copiesDeposees.id, id));
}
