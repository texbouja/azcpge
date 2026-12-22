/**
 * **Les copies corrigées** (chantier 0.99, lot 4) — ce que Claude a corrigé,
 * ce que le correcteur en valide, et la livraison.
 *
 * - Le **correcteur** (l'enseignant dont le dossier porte le scan) voit les
 *   copies de son paquet, valide ou change chaque note, puis **livre** : les
 *   notes s'écrivent dans `notes`, à son nom (`correcteurId`, `saisiePar`).
 *   C'est la seule saisie de note d'un enseignant (règle 1) : elle porte sur
 *   son paquet, avant le rendu, et ne remplace jamais une note déjà posée.
 * - La **direction** et l'administration voient toutes les copies.
 * - L'**élève** lit sa copie quand elle est livrée et le DS rendu.
 *
 * Le PDF se lit dans les Files du correcteur, à son nom.
 */
import { and, asc, eq, inArray, isNull, isNotNull } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { classes, copiesCorrigees, devoirs, inscriptions, notes, periodes, personnes } from '@/db/schema';
import { jetonAuNomDe } from '@/lib/identite/jeton';
import { stalwartInterne } from '@/lib/identite/mode';
import { lireNoeuds } from '@/lib/lms/fichiers';
import { downloadFileBlob } from '@/lib/wopi/files';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';
import type { Garde } from '@/lib/sis/garde';

type Base = ReturnType<typeof baseSis>;

export const ECRAN_DES_CORRECTIONS = 'corrections';

export class CorrectionRefusee extends Error {
  constructor(readonly code: 'copie_inconnue' | 'copie_livree' | 'devoir_rendu' | 'valeur_invalide' | 'copie_perdue') {
    super(code);
  }
}

export interface Regard {
  /** `direction` voit tout ; `correcteur` son paquet. */
  vue: 'direction' | 'correcteur' | null;
  moi: string | null;
}

export async function regardDuCompte(base: Base, garde: Garde): Promise<Regard> {
  const [p] = await base.select({ id: personnes.id }).from(personnes).where(eq(personnes.email, garde.adresse)).limit(1);
  const vue = garde.peut(ECRAN_DES_CORRECTIONS, 'valider') ? 'correcteur' : garde.session.ecrans[ECRAN_DES_CORRECTIONS] ? 'direction' : null;
  return { vue, moi: p?.id ?? null };
}

export interface CopieALEcran {
  id: string;
  devoirId: string;
  eleve: string;
  classe: string | null;
  correcteurId: string;
  correcteur: string;
  points: Array<{ question: string; points: number; bareme: number }>;
  proposee: number;
  bareme: number;
  aVerifier: string[];
  valeur: number | null;
  livree: boolean;
}

export interface DevoirALEcran {
  id: string;
  libelle: string;
  jour: string;
  rendu: boolean;
}

/** Les devoirs qui ont des copies corrigées, et ces copies — celles du paquet, ou toutes. */
export async function lesCopies(base: Base, regard: Regard, devoirId: string | null): Promise<{ devoirs: DevoirALEcran[]; copies: CopieALEcran[] }> {
  if (!regard.vue || (regard.vue === 'correcteur' && !regard.moi)) return { devoirs: [], copies: [] };
  const lesSiennes = regard.vue === 'correcteur' ? eq(copiesCorrigees.correcteurId, regard.moi!) : undefined;

  const lesDevoirs = await base
    .selectDistinct({ id: devoirs.id, libelle: periodes.libelle, jour: periodes.debutLe, renduLe: devoirs.renduLe })
    .from(copiesCorrigees)
    .innerJoin(devoirs, eq(devoirs.id, copiesCorrigees.devoirId))
    .innerJoin(periodes, eq(periodes.id, devoirs.periodeId))
    .where(lesSiennes)
    .orderBy(asc(periodes.debutLe));
  const liste = lesDevoirs.map((d) => ({ id: d.id, libelle: d.libelle, jour: d.jour, rendu: d.renduLe !== null }));
  const choisi = liste.find((d) => d.id === devoirId) ?? liste[liste.length - 1];
  if (!choisi) return { devoirs: [], copies: [] };

  const eleve = personnes;
  const lignes = await base
    .select({ c: copiesCorrigees, nom: eleve.nom, prenom: eleve.prenom })
    .from(copiesCorrigees)
    .innerJoin(eleve, eq(eleve.id, copiesCorrigees.personneId))
    .where(and(eq(copiesCorrigees.devoirId, choisi.id), lesSiennes))
    .orderBy(asc(eleve.nom), asc(eleve.prenom));

  const ids = [...new Set(lignes.flatMap((l) => [l.c.personneId, l.c.correcteurId]))];
  const [lesClasses, lesCorrecteurs] = ids.length
    ? await Promise.all([
        base
          .select({ personneId: inscriptions.personneId, classe: classes.nom })
          .from(inscriptions)
          .innerJoin(classes, eq(classes.id, inscriptions.classeId))
          .where(inArray(inscriptions.personneId, ids)),
        base.select({ id: personnes.id, nom: personnes.nom }).from(personnes).where(inArray(personnes.id, ids))
      ])
    : [[], []];
  const classeDe = new Map(lesClasses.map((c) => [c.personneId, c.classe]));
  const nomDe = new Map(lesCorrecteurs.map((c) => [c.id, c.nom]));

  return {
    devoirs: liste,
    copies: lignes.map(({ c, nom, prenom }) => ({
      id: c.id,
      devoirId: c.devoirId,
      eleve: `${nom} ${prenom}`,
      classe: classeDe.get(c.personneId) ?? null,
      correcteurId: c.correcteurId,
      correcteur: nomDe.get(c.correcteurId) ?? '',
      points: c.points,
      proposee: Number(c.proposee),
      bareme: c.points.reduce((s, q) => s + q.bareme, 0),
      aVerifier: c.aVerifier,
      valeur: c.valeur === null ? null : Number(c.valeur),
      livree: c.livreeLe !== null
    }))
  };
}

/** La copie, si le correcteur la tient. */
async function saCopie(base: Base, regard: Regard, id: string) {
  const [c] = await base.select().from(copiesCorrigees).where(eq(copiesCorrigees.id, id));
  if (!c || regard.vue !== 'correcteur' || c.correcteurId !== regard.moi) throw new CorrectionRefusee('copie_inconnue');
  return c;
}

/**
 * **Valider une note** — la proposée, ou une autre ; vide, la copie revient
 * à la proposition. Une copie livrée ne change plus ici : sa note est dans
 * `notes`, et se rectifie par la scolarité.
 */
export async function valider(base: Base, regard: Regard, id: string, brute: unknown): Promise<number | null> {
  const c = await saCopie(base, regard, id);
  if (c.livreeLe) throw new CorrectionRefusee('copie_livree');
  const bareme = c.points.reduce((s, q) => s + q.bareme, 0);
  const vide = brute === null || brute === '';
  const valeur = vide ? null : Number(String(brute).replace(',', '.'));
  if (valeur !== null && (!Number.isFinite(valeur) || valeur < 0 || valeur > bareme || Math.round(valeur * 4) !== valeur * 4)) {
    throw new CorrectionRefusee('valeur_invalide');
  }
  await base
    .update(copiesCorrigees)
    .set({ valeur: valeur === null ? null : String(valeur), valideeLe: valeur === null ? null : new Date() })
    .where(eq(copiesCorrigees.id, id));
  return valeur;
}

/**
 * **Livrer le paquet** : chaque copie validée et pas encore livrée devient
 * une note, au nom du correcteur. Une note déjà posée pour l'élève — par la
 * scolarité, ou par un autre paquet — n'est pas remplacée : la copie reste
 * à livrer, et se compte. Le DS rendu, plus rien ne se livre : une note
 * rendue ne change qu'avec un motif.
 */
export async function livrer(base: Base, regard: Regard, devoirId: string): Promise<{ livrees: number; dejaNotees: number }> {
  if (regard.vue !== 'correcteur' || !regard.moi) throw new CorrectionRefusee('copie_inconnue');
  const [d] = await base.select({ renduLe: devoirs.renduLe }).from(devoirs).where(eq(devoirs.id, devoirId));
  if (!d) throw new CorrectionRefusee('copie_inconnue');
  if (d.renduLe) throw new CorrectionRefusee('devoir_rendu');

  return base.transaction(async (tx) => {
    const pretes = await tx
      .select()
      .from(copiesCorrigees)
      .where(and(eq(copiesCorrigees.devoirId, devoirId), eq(copiesCorrigees.correcteurId, regard.moi!), isNull(copiesCorrigees.livreeLe), isNotNull(copiesCorrigees.valeur)));
    if (!pretes.length) return { livrees: 0, dejaNotees: 0 };
    const posees = new Set(
      (await tx.select({ personneId: notes.personneId }).from(notes).where(and(eq(notes.devoirId, devoirId), inArray(notes.personneId, pretes.map((c) => c.personneId))))).map((n) => n.personneId)
    );
    const aLivrer = pretes.filter((c) => !posees.has(c.personneId));
    if (aLivrer.length) {
      await tx.insert(notes).values(
        aLivrer.map((c) => ({ id: crypto.randomUUID(), devoirId, personneId: c.personneId, valeur: c.valeur, absent: false, correcteurId: regard.moi, saisiePar: regard.moi }))
      );
      await tx.update(copiesCorrigees).set({ livreeLe: new Date() }).where(inArray(copiesCorrigees.id, aLivrer.map((c) => c.id)));
    }
    return { livrees: aLivrer.length, dejaNotees: pretes.length - aLivrer.length };
  });
}

/**
 * **Qui lit le PDF** : le correcteur de la copie, la direction, et l'élève —
 * sa copie, livrée, le DS rendu.
 */
export async function peutLire(base: Base, garde: Garde, id: string): Promise<boolean> {
  const [c] = await base
    .select({ personneId: copiesCorrigees.personneId, correcteurId: copiesCorrigees.correcteurId, livreeLe: copiesCorrigees.livreeLe, renduLe: devoirs.renduLe })
    .from(copiesCorrigees)
    .innerJoin(devoirs, eq(devoirs.id, copiesCorrigees.devoirId))
    .where(eq(copiesCorrigees.id, id));
  if (!c) return false;
  const regard = await regardDuCompte(base, garde);
  if (regard.vue === 'direction') return true;
  if (regard.moi && c.correcteurId === regard.moi) return true;
  return regard.moi === c.personneId && c.livreeLe !== null && c.renduLe !== null;
}

/** Le PDF corrigé, lu dans les Files du correcteur, à son nom. */
export async function lireLaCopie(base: Base, id: string): Promise<{ nom: string; octets: Uint8Array }> {
  const [c] = await base
    .select({ compte: copiesCorrigees.compte, noeud: copiesCorrigees.noeud, adresse: personnes.email })
    .from(copiesCorrigees)
    .innerJoin(personnes, eq(personnes.id, copiesCorrigees.correcteurId))
    .where(eq(copiesCorrigees.id, id));
  if (!c) throw new CorrectionRefusee('copie_inconnue');
  const adresse = c.adresse.toLowerCase();
  const creds: StalwartCredentials = {
    serverUrl: stalwartInterne(),
    authHeader: `Bearer ${(await jetonAuNomDe(adresse, 'corrections')).jeton}`,
    username: adresse,
    hasSessionCookie: false,
    slot: 0,
    trusted: true
  };
  const [n] = await lireNoeuds(creds, c.compte, [c.noeud]);
  if (!n?.blobId) throw new CorrectionRefusee('copie_perdue');
  const r = await downloadFileBlob({ serverUrl: creds.serverUrl, authHeader: creds.authHeader, trusted: true }, c.compte, n.blobId, n.name, 'application/pdf');
  if (!r.ok) throw new CorrectionRefusee('copie_perdue');
  return { nom: n.name, octets: new Uint8Array(await r.arrayBuffer()) };
}

/** Les copies livrées des devoirs rendus, par `devoir:élève` — ce que l'élève ouvre depuis ses notes. */
export async function copiesLivrees(base: Base, devoirIds: string[], personneIds: string[]): Promise<Map<string, string>> {
  if (!devoirIds.length || !personneIds.length) return new Map();
  const lignes = await base
    .select({ id: copiesCorrigees.id, devoirId: copiesCorrigees.devoirId, personneId: copiesCorrigees.personneId })
    .from(copiesCorrigees)
    .innerJoin(devoirs, eq(devoirs.id, copiesCorrigees.devoirId))
    .where(and(inArray(copiesCorrigees.devoirId, devoirIds), inArray(copiesCorrigees.personneId, personneIds), isNotNull(copiesCorrigees.livreeLe), isNotNull(devoirs.renduLe)));
  return new Map(lignes.map((l) => [`${l.devoirId}:${l.personneId}`, l.id]));
}
