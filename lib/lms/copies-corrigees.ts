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
import { and, asc, eq, inArray } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { classes, copiesCorrigees, copiesDeposees, inscriptions, personnes } from '@/db/schema';
import { creer, dossierEnfant, lireNoeuds, nomLibre, nomPourLeDrive, sousArbre, supprimer } from '@/lib/lms/fichiers';
import { downloadFileBlob, uploadFileBlob } from '@/lib/wopi/files';
import { optimiserLePdf } from '@/lib/lms/optimiser-pdf';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';
import { copieDuReleve, pointsSaisis, type CopieDuReleve } from '@/lib/lms/releve-des-copies';

type Base = ReturnType<typeof baseSis>;

export class CopieRefusee extends Error {
  constructor(readonly code: 'copie_inconnue' | 'question_inconnue' | 'points_invalides' | 'copie_perdue' | 'nom_invalide' | 'deja_corrigee' | 'sans_dossier' | 'envoi_tronque') {
    super(code);
  }
}

/** La personne derrière une adresse : le correcteur, s'il en est un. */
export async function personneDe(base: Base, adresse: string): Promise<{ id: string; nom: string } | null> {
  const [p] = await base.select({ id: personnes.id, nom: personnes.nom }).from(personnes).where(eq(personnes.email, adresse.toLowerCase())).limit(1);
  return p ?? null;
}

/** Le paquet d'un correcteur sur une publication, rangé par nom. */
export async function sesCopies(base: Base, publicationId: string, correcteurId: string): Promise<CopieDuReleve[]> {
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
  return lignes.map(({ c, identifiant, nom, prenom }) =>
    copieDuReleve({ id: c.id, identifiant, nom, prenom, classe: classeDe.get(c.personneId) ?? null, points: c.points, rectifications: c.rectifications, aVerifier: c.aVerifier })
  );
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
}

/** Les scans d'un correcteur qui attendent encore leur correction. */
export async function sesDepots(base: Base, publicationId: string, correcteurId: string): Promise<Depot[]> {
  const [deposes, corriges] = await Promise.all([
    base
      .select({ id: copiesDeposees.id, nom: copiesDeposees.nom, octetsRecus: copiesDeposees.octetsRecus, octets: copiesDeposees.octets, noeud: copiesDeposees.noeud })
      .from(copiesDeposees)
      .where(and(eq(copiesDeposees.publicationId, publicationId), eq(copiesDeposees.correcteurId, correcteurId)))
      .orderBy(asc(copiesDeposees.nom)),
    base.select({ scan: copiesCorrigees.scan }).from(copiesCorrigees).where(eq(copiesCorrigees.publicationId, publicationId))
  ]);
  const faits = new Set(corriges.map((c) => c.scan));
  return deposes.filter((d) => !faits.has(d.noeud)).map(({ noeud: _, ...d }) => d);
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
 * se retire, puis se redépose.
 */
export async function deposer(
  base: Base,
  pub: PublicationDuDepot,
  correcteurId: string,
  brut: string,
  recus: Uint8Array
): Promise<Depot> {
  const voulu = nomDuScan(brut);
  if (!voulu) throw new CopieRefusee('nom_invalide');
  if (!pub.dossier) throw new CopieRefusee('sans_dossier');

  const creds = pub.ecrire;
  const octets = await optimiserLePdf(recus);
  const noeuds = await sousArbre(creds, pub.compte, pub.dossier);
  const dossier = await dossierEnfant(creds, pub.compte, noeuds, pub.dossier, DOSSIER_DES_COPIES);
  const enBase = await base.select({ nom: copiesDeposees.nom }).from(copiesDeposees).where(eq(copiesDeposees.publicationId, pub.id));
  const nom = nomLibre([...noeuds, ...enBase.map((d, i) => ({ id: `base-${i}`, name: d.nom, parentId: dossier }))], dossier, voulu);

  const blob = await uploadFileBlob(creds, pub.compte, octets.buffer.slice(octets.byteOffset, octets.byteOffset + octets.byteLength) as ArrayBuffer, 'application/pdf');
  if (blob.size !== octets.length) throw new CopieRefusee('envoi_tronque');
  const [noeud] = await creer(creds, pub.compte, [{ name: nom, parentId: dossier, blobId: blob.blobId, type: 'application/pdf' }]);

  const id = crypto.randomUUID();
  await base.insert(copiesDeposees).values({ id, publicationId: pub.id, correcteurId, compte: pub.compte, noeud, nom, octetsRecus: recus.length, octets: octets.length });
  return { id, nom, octetsRecus: recus.length, octets: octets.length };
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
