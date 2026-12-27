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
import { alias } from 'drizzle-orm/pg-core';
import type { baseSis } from '@/db/client';
import { classes, copiesCorrigees, copiesDeposees, fourchettesDesCopies, inscriptions, modificationsDesCopies, personnes } from '@/db/schema';
import { tousLesCours } from '@/lib/lms/cours';
import { groupeMatiereNiveau } from '@/lib/lms/groupes';
import { creer, dossierEnfant, lireNoeuds, nomLibre, nomPourLeDrive, sousArbre, supprimer } from '@/lib/lms/fichiers';
import { downloadFileBlob, uploadFileBlob } from '@/lib/wopi/files';
import { optimiserLePdf } from '@/lib/lms/optimiser-pdf';
import { exigerLeBudget } from '@/lib/lms/budget-des-copies';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';
import { copieDuReleve, pointsSaisis, type CopieDuReleve } from '@/lib/lms/releve-des-copies';

type Base = ReturnType<typeof baseSis>;

export class CopieRefusee extends Error {
  constructor(readonly code: 'copie_inconnue' | 'question_inconnue' | 'points_invalides' | 'copie_perdue' | 'nom_invalide' | 'deja_corrigee' | 'budget_epuise' | 'sans_dossier' | 'envoi_tronque' | 'trop_d_envois' | 'remplacement_en_attente' | 'fourchette_invalide' | 'fourchette_inversee' | 'bareme_invalide' | 'note_invalide' | 'eleve_inconnu' | 'deja_notee' | 'sans_detail') {
    super(code);
  }
}

/** La personne derrière une adresse : le correcteur, s'il en est un. */
export async function personneDe(base: Base, adresse: string): Promise<{ id: string; nom: string } | null> {
  const [p] = await base.select({ id: personnes.id, nom: personnes.nom }).from(personnes).where(eq(personnes.email, adresse.toLowerCase())).limit(1);
  return p ?? null;
}

/** Une copie du relevé commun (lot 13) : son correcteur, et si c'est celui qui lit. */
export interface CopieDuDevoir extends CopieDuReleve {
  /** L'élève (sa fiche) : une note ne se saisit pas deux fois. */
  eleveId: string;
  correcteur: string;
  mienne: boolean;
}

const correcteurs = alias(personnes, 'correcteur');

/**
 * **Les copies corrigées d'une publication**, rangées par nom, chacune avec
 * son correcteur (lot 13 : tous correcteurs confondus). Avec `seulement`, le
 * paquet de `moi` seul. Avec `lire` (la
 * session du lecteur), chaque PDF se vérifie dans le Drive : un fichier
 * supprimé — par l'administrateur, ou à la main dans Files — se dit
 * indisponible.
 */
export async function lesCopies(base: Base, publicationId: string, moi: string, lire?: StalwartCredentials, seulement = false): Promise<CopieDuDevoir[]> {
  const lignes = await base
    .select({ c: copiesCorrigees, identifiant: personnes.codeInscription, nom: personnes.nom, prenom: personnes.prenom, cNom: correcteurs.nom, cPrenom: correcteurs.prenom })
    .from(copiesCorrigees)
    .innerJoin(personnes, eq(personnes.id, copiesCorrigees.personneId))
    .innerJoin(correcteurs, eq(correcteurs.id, copiesCorrigees.correcteurId))
    .where(and(eq(copiesCorrigees.publicationId, publicationId), seulement ? eq(copiesCorrigees.correcteurId, moi) : undefined))
    .orderBy(asc(personnes.nom), asc(personnes.prenom));
  if (!lignes.length) return [];
  const lesClasses = await base
    .select({ personneId: inscriptions.personneId, classe: classes.nom })
    .from(inscriptions)
    .innerJoin(classes, eq(classes.id, inscriptions.classeId))
    .where(inArray(inscriptions.personneId, lignes.map((l) => l.c.personneId)));
  const classeDe = new Map(lesClasses.map((c) => [c.personneId, c.classe]));
  const avecPdf = lignes.flatMap((l) => (!l.c.supprimeLe && l.c.noeud ? [{ compte: l.c.compte, noeud: l.c.noeud }] : []));
  const presents = lire && avecPdf.length ? await noeudsPresents(lire, avecPdf) : null;
  return lignes.map(({ c, identifiant, nom, prenom, cNom, cPrenom }) => ({
    ...copieDuReleve({
      id: c.id,
      identifiant,
      nom,
      prenom,
      classe: classeDe.get(c.personneId) ?? null,
      points: c.points,
      rectifications: c.rectifications,
      aVerifier: c.aVerifier,
      noteSaisie: c.noteSaisie === null ? null : Number(c.noteSaisie),
      proposeeSaisie: Number(c.proposee),
      sansPdf: !c.noeud,
      disponible: !!c.noeud && !c.supprimeLe && (presents?.has(c.noeud) ?? true)
    }),
    eleveId: c.personneId,
    correcteur: [cNom, cPrenom].filter(Boolean).join(' '),
    mienne: c.correcteurId === moi
  }));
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

/** Une copie de la publication ; avec `correcteurId`, du paquet de ce correcteur seulement. */
async function saCopie(base: Base, publicationId: string, correcteurId: string | null, id: string) {
  const [c] = await base
    .select()
    .from(copiesCorrigees)
    .where(and(eq(copiesCorrigees.id, id), eq(copiesCorrigees.publicationId, publicationId), correcteurId ? eq(copiesCorrigees.correcteurId, correcteurId) : undefined));
  if (!c) throw new CopieRefusee('copie_inconnue');
  return c;
}

/** Une note globale saisie : un nombre au quart de point, de 0 à 1000. `undefined` : elle ne se lit pas. Pur. */
export function noteSaisie(brute: unknown): number | undefined {
  if (brute === null || brute === undefined || String(brute).trim() === '') return undefined;
  const n = Number(String(brute).trim().replace(',', '.'));
  if (!Number.isFinite(n) || n < 0 || n > 1000 || Math.round(n * 4) !== n * 4) return undefined;
  return n;
}

/** Une ligne au journal des modifications (lot 15) : le serveur seul le lit. */
async function journaliser(base: Base, m: { publicationId: string; copieId: string; eleveId: string; auteurId: string; genre: 'saisie' | 'note' | 'questions'; avant: unknown; apres: unknown }) {
  await base.insert(modificationsDesCopies).values({ id: crypto.randomUUID(), ...m });
}

/**
 * **Modifier une copie** (lot 15 : tout professeur du devoir, Sadik, 27 déc.)
 * — une copie corrigée par question reçoit ses points (`questions` : une
 * saisie par question, vide pour rendre la question à la proposition), et
 * son total se calcule ; une copie sans détail reçoit sa note globale
 * (`note`). Le changement s'inscrit au journal ; rien ne change, rien ne
 * s'inscrit.
 */
export async function modifierLaCopie(base: Base, publicationId: string, auteurId: string, id: string, corps: { questions?: unknown; note?: unknown }): Promise<void> {
  const c = await saCopie(base, publicationId, null, id);
  if (!c.points.length) {
    const note = noteSaisie(corps.note);
    if (note === undefined) throw new CopieRefusee('note_invalide');
    const avant = c.noteSaisie === null ? null : Number(c.noteSaisie);
    if (note === avant) return;
    await base.update(copiesCorrigees).set({ noteSaisie: String(note) }).where(eq(copiesCorrigees.id, id));
    await journaliser(base, { publicationId, copieId: id, eleveId: c.personneId, auteurId, genre: 'note', avant: { note: avant }, apres: { note } });
    return;
  }
  const saisies = corps.questions && typeof corps.questions === 'object' ? (corps.questions as Record<string, unknown>) : null;
  if (!saisies) throw new CopieRefusee('sans_detail');
  const rectifications = { ...c.rectifications };
  for (const [question, brute] of Object.entries(saisies)) {
    const q = c.points.find((p) => p.question === question);
    if (!q) throw new CopieRefusee('question_inconnue');
    const points = pointsSaisis(brute, q.bareme);
    if (points === undefined) throw new CopieRefusee('points_invalides');
    if (points === null || points === q.points) delete rectifications[question];
    else rectifications[question] = points;
  }
  const memes = (x: Record<string, number>, y: Record<string, number>) => Object.keys(x).length === Object.keys(y).length && Object.entries(x).every(([k, v]) => y[k] === v);
  if (memes(rectifications, c.rectifications)) return;
  await base.update(copiesCorrigees).set({ rectifications }).where(eq(copiesCorrigees.id, id));
  await journaliser(base, { publicationId, copieId: id, eleveId: c.personneId, auteurId, genre: 'questions', avant: c.rectifications, apres: rectifications });
}

/**
 * Le PDF corrigé d'une copie, lu avec la session du lecteur : tout lecteur du
 * relevé l'ouvre (lot 13) ; `correcteurId` le restreint à un paquet.
 */
export async function lireLaCopie(base: Base, publicationId: string, correcteurId: string | null, creds: StalwartCredentials, id: string): Promise<{ nom: string; octets: Uint8Array }> {
  const c = await saCopie(base, publicationId, correcteurId, id);
  if (c.supprimeLe || !c.noeud) throw new CopieRefusee('copie_perdue');
  const [n] = await lireNoeuds(creds, c.compte, [c.noeud]);
  if (!n?.blobId) throw new CopieRefusee('copie_perdue');
  const r = await downloadFileBlob(creds, c.compte, n.blobId, n.name, 'application/pdf');
  if (!r.ok) throw new CopieRefusee('copie_perdue');
  return { nom: n.name, octets: new Uint8Array(await r.arrayBuffer()) };
}

// ---------------------------------------------------------- la fourchette

export interface Fourchette {
  min: number | null;
  max: number | null;
  /** Le total des points retenu ; `null`, celui du document du devoir. */
  bareme: number | null;
}

/** La fourchette d'un devoir ; sans ligne, aucune borne. */
export async function laFourchette(base: Base, publicationId: string): Promise<Fourchette> {
  const [f] = await base.select().from(fourchettesDesCopies).where(eq(fourchettesDesCopies.publicationId, publicationId)).limit(1);
  const nombre = (v: string | null | undefined) => (v == null ? null : Number(v));
  return { min: nombre(f?.noteMin20), max: nombre(f?.noteMax20), bareme: nombre(f?.bareme) };
}

/** Une borne saisie : vide → `null` ; sinon de 0 à 20, au centième. `undefined` : elle ne se lit pas. Pur. */
export function borneSaisie(brute: unknown): number | null | undefined {
  if (brute === null || brute === undefined || String(brute).trim() === '') return null;
  const n = Number(String(brute).trim().replace(',', '.'));
  if (!Number.isFinite(n) || n < 0 || n > 20 || Math.round(n * 100) !== n * 100) return undefined;
  return n;
}

/** Un barème saisi : vide → `null` ; sinon un total positif, au centième, jusqu'à 1000. `undefined` : il ne se lit pas. Pur. */
export function baremeSaisi(brute: unknown): number | null | undefined {
  if (brute === null || brute === undefined || String(brute).trim() === '') return null;
  const n = Number(String(brute).trim().replace(',', '.'));
  if (!Number.isFinite(n) || n <= 0 || n > 1000 || Math.round(n * 100) !== n * 100) return undefined;
  return n;
}

/** **Régler la fourchette** d'un devoir, et son barème, communs à ses correcteurs. */
export async function poserLaFourchette(base: Base, publicationId: string, personneId: string, brute: { min?: unknown; max?: unknown; bareme?: unknown }): Promise<Fourchette> {
  const min = borneSaisie(brute.min);
  const max = borneSaisie(brute.max);
  const bareme = baremeSaisi(brute.bareme);
  if (min === undefined || max === undefined) throw new CopieRefusee('fourchette_invalide');
  if (bareme === undefined) throw new CopieRefusee('bareme_invalide');
  if (min !== null && max !== null && min >= max) throw new CopieRefusee('fourchette_inversee');
  const texte = (n: number | null) => (n === null ? null : String(n));
  const valeurs = { noteMin20: texte(min), noteMax20: texte(max), bareme: texte(bareme), modifieePar: personneId, modifieeLe: new Date() };
  await base
    .insert(fourchettesDesCopies)
    .values({ publicationId, ...valeurs })
    .onConflictDoUpdate({ target: fourchettesDesCopies.publicationId, set: valeurs });
  return { min, max, bareme };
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
  /**
   * **La copie au relevé qu'il double** (lot 16) : la tâche l'a corrigé et y a
   * reconnu un élève déjà au relevé. `nouvelle` est la note qu'il donnerait ;
   * `rectifiee`, si la copie porte des changements à la main.
   */
  doublon: { copie: string; nom: string; prenom: string; retenue: number; nouvelle: number | null; rectifiee: boolean; mienne: boolean } | null;
}

/** Les scans d'un correcteur qui attendent encore leur correction ; ceux que l'administrateur a supprimés n'y sont plus. */
export async function sesDepots(base: Base, publicationId: string, correcteurId: string, lire?: StalwartCredentials): Promise<Depot[]> {
  const [deposes, corriges] = await Promise.all([
    base
      .select({
        id: copiesDeposees.id,
        nom: copiesDeposees.nom,
        octetsRecus: copiesDeposees.octetsRecus,
        octets: copiesDeposees.octets,
        noeud: copiesDeposees.noeud,
        compte: copiesDeposees.compte,
        remplace: copiesDeposees.remplace,
        doublonDe: copiesDeposees.doublonDe,
        doublonNote: copiesDeposees.doublonNote
      })
      .from(copiesDeposees)
      .where(and(eq(copiesDeposees.publicationId, publicationId), eq(copiesDeposees.correcteurId, correcteurId), isNull(copiesDeposees.supprimeLe)))
      .orderBy(asc(copiesDeposees.nom)),
    base.select({ scan: copiesCorrigees.scan }).from(copiesCorrigees).where(eq(copiesCorrigees.publicationId, publicationId))
  ]);
  const faits = new Set(corriges.map((c) => c.scan));
  const attente = deposes.filter((d) => !faits.has(d.noeud));
  const presents = lire && attente.length ? await noeudsPresents(lire, attente) : null;
  const ids = [...new Set(attente.flatMap((d) => (d.doublonDe ? [d.doublonDe] : [])))];
  const doubles = ids.length ? await lesCopies(base, publicationId, correcteurId).then((l) => new Map(l.filter((c) => ids.includes(c.id)).map((c) => [c.id, c]))) : new Map<string, CopieDuDevoir>();
  return attente.map(({ noeud, compte: _, doublonDe, doublonNote, ...d }) => {
    const c = doublonDe ? doubles.get(doublonDe) : undefined;
    const doublon = c
      ? { copie: c.id, nom: c.nom, prenom: c.prenom, retenue: c.retenue, nouvelle: doublonNote === null ? null : Number(doublonNote), rectifiee: c.retenue !== c.proposee || c.questions.some((q) => q.rectifiee !== null), mienne: c.mienne }
      : null;
    return { ...d, disponible: presents?.has(noeud) ?? true, doublon };
  });
}

/**
 * **Remplacer la copie par son doublon** (lot 16) : le scan reçoit la copie
 * qu'il remplace, comme par *Remplacer le scan* ; la correction déjà faite
 * se pose au passage suivant, sans être refaite. Au correcteur de la copie,
 * qui a déposé le scan ; un autre remplacement en attente l'arrête.
 */
export async function remplacerParLeDoublon(base: Base, pub: PublicationDuDepot, correcteurId: string, id: string): Promise<void> {
  const [d] = await base
    .select()
    .from(copiesDeposees)
    .where(and(eq(copiesDeposees.id, id), eq(copiesDeposees.publicationId, pub.id), eq(copiesDeposees.correcteurId, correcteurId), isNull(copiesDeposees.supprimeLe)));
  if (!d?.doublonDe) throw new CopieRefusee('copie_inconnue');
  const c = await saCopie(base, pub.id, correcteurId, d.doublonDe);
  if (c.supprimeLe) throw new CopieRefusee('copie_perdue');
  if ((await remplacementsEnAttente(base, pub.id, c)).length) throw new CopieRefusee('remplacement_en_attente');
  await base.update(copiesDeposees).set({ remplace: c.id }).where(eq(copiesDeposees.id, d.id));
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
    if (!c.scan) throw new CopieRefusee('sans_detail');
    if ((await remplacementsEnAttente(base, pub.id, c)).length) throw new CopieRefusee('remplacement_en_attente');
  }

  const octets = await optimiserLePdf(recus);
  const { noeud, nom } = await rangerDansCopies(base, { ...pub, dossier: pub.dossier }, octets, voulu);

  const id = crypto.randomUUID();
  await base.insert(copiesDeposees).values({ id, publicationId: pub.id, correcteurId, compte: pub.compte, noeud, nom, octetsRecus: recus.length, octets: octets.length, remplace });
  return { id, nom, octetsRecus: recus.length, octets: octets.length, disponible: true, remplace, doublon: null };
}

/**
 * Un PDF allégé, rangé dans le dossier `Copies` de la publication, sous un
 * nom libre (`Scan (2).pdf`). Le budget des copies le compte d'abord.
 */
async function rangerDansCopies(base: Base, pub: PublicationDuDepot & { dossier: string }, octets: Uint8Array, voulu: string): Promise<{ noeud: string; nom: string }> {
  const creds = pub.ecrire;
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
  return { noeud, nom };
}

// --------------------------------------------------------- les notes saisies

/** Un élève à qui une note peut se saisir. */
export interface EleveDuDevoir {
  id: string;
  nom: string;
  prenom: string;
  classe: string;
}

/** **Les élèves d'un devoir** : ceux des classes où la matière de l'espace s'enseigne à son niveau, l'année de la publication. */
export async function elevesDuDevoir(base: Base, pub: { espace: string | null; annee: string }): Promise<EleveDuDevoir[]> {
  if (!pub.espace) return [];
  const cours = (await tousLesCours(base)).filter((c) => c.annee === pub.annee && groupeMatiereNiveau(c.matiereCle ?? c.matiere, c.niveau) === pub.espace);
  const noms = [...new Set(cours.map((c) => c.classe))];
  if (!noms.length) return [];
  return base
    .select({ id: personnes.id, nom: personnes.nom, prenom: personnes.prenom, classe: classes.nom })
    .from(inscriptions)
    .innerJoin(classes, eq(classes.id, inscriptions.classeId))
    .innerJoin(personnes, eq(personnes.id, inscriptions.personneId))
    .where(and(eq(inscriptions.annee, pub.annee), inArray(classes.nom, noms)))
    .orderBy(asc(personnes.nom), asc(personnes.prenom));
}

/**
 * **Saisir une note** (lot 15 ; Sadik, 27 déc. 2026) — pour une copie
 * corrigée à la main ou par d'autres moyens : l'élève et sa note globale ;
 * le scan de la copie corrigée, s'il vient, est allégé et rangé dans
 * `Copies`, sans autre lecture. Qui saisit en est le correcteur. Un élève
 * qui a déjà sa copie au relevé se refuse.
 */
export async function saisirUneNote(
  base: Base,
  pub: PublicationDuDepot & { espace: string | null; annee: string },
  correcteurId: string,
  eleveId: string,
  brute: unknown,
  recus: Uint8Array | null
): Promise<string> {
  const note = noteSaisie(brute);
  if (note === undefined) throw new CopieRefusee('note_invalide');
  const eleve = (await elevesDuDevoir(base, pub)).find((e) => e.id === eleveId);
  if (!eleve) throw new CopieRefusee('eleve_inconnu');
  const [deja] = await base.select({ id: copiesCorrigees.id }).from(copiesCorrigees).where(and(eq(copiesCorrigees.publicationId, pub.id), eq(copiesCorrigees.personneId, eleveId)));
  if (deja) throw new CopieRefusee('deja_notee');
  let noeud: string | null = null;
  let octets: number | null = null;
  if (recus?.length) {
    if (!pub.dossier) throw new CopieRefusee('sans_dossier');
    const alleges = await optimiserLePdf(recus);
    noeud = (await rangerDansCopies(base, { ...pub, dossier: pub.dossier }, alleges, nomPourLeDrive(`${eleve.nom} ${eleve.prenom}${SUFFIXE_CORRIGE}`))).noeud;
    octets = alleges.length;
  }
  const id = crypto.randomUUID();
  await base.insert(copiesCorrigees).values({ id, publicationId: pub.id, personneId: eleveId, correcteurId, compte: pub.compte, noeud, scan: null, points: [], proposee: String(note), noteSaisie: String(note), octets });
  await journaliser(base, { publicationId: pub.id, copieId: id, eleveId, auteurId: correcteurId, genre: 'saisie', avant: null, apres: { note, pdf: !!noeud } });
  return id;
}

/** Les scans déposés sur une copie corrigée, pas encore recorrigés : celui qu'elle porte est déjà fait. */
async function remplacementsEnAttente(base: Base, publicationId: string, c: { id: string; scan: string | null }) {
  if (!c.scan) return [];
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
  const fichiers = [...new Set([c.noeud, c.scan, ...attente.map((d) => d.noeud)])].filter((n): n is string => !!n);
  if (fichiers.length) await supprimer(pub.ecrire, c.compte, fichiers);
  if (attente.length) await base.delete(copiesDeposees).where(inArray(copiesDeposees.id, attente.map((d) => d.id)));
  if (c.scan)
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
