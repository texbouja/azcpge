/**
 * **Le budget des copies** (chantier 0.99, lot 7 ; Sadik, 23 déc. 2026) —
 * les copies d'un devoir appartiennent au centre, non à une personne : le
 * quota d'un auteur ne compte que les pièces de ses publications d'espace,
 * jamais leur dossier `Copies`. Elles ont donc un budget à elles, pour
 * toutes les corrections, que l'administrateur règle dans la console.
 *
 * Le poids se lit en base — chaque scan et chaque copie corrigée y gardent le
 * leur — pour qu'un dépôt se mesure sans parcourir le Drive.
 *
 * **La suppression se fait par intention** : l'administrateur supprime les
 * copies d'un devoir, sans avoir à ouvrir l'espace commun — le compte des
 * tâches le fait pour lui. Les lignes restent : le relevé, ses notes, ses
 * rectifications et son export demeurent ; les liens disent que le fichier
 * n'est plus disponible.
 */
import { and, count, desc, eq, inArray, isNull, max, sql, sum } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { copiesCorrigees, copiesDeposees, lmsPublications, parametres } from '@/db/schema';
import { sousArbre, supprimer } from '@/lib/lms/fichiers';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';
import { CopieRefusee, DOSSIER_DES_COPIES } from '@/lib/lms/copies-corrigees';
import { supprimerLesOriginaux } from '@/lib/lms/originaux';

type Base = ReturnType<typeof baseSis>;

export const CLE_QUOTA_COPIES = 'quota_copies_octets';

/** Le budget ; nul : aucun n'est posé, et rien ne se refuse. */
export async function lireLeBudget(base: Base): Promise<number | null> {
  const [p] = await base.select({ valeur: parametres.valeur }).from(parametres).where(eq(parametres.cle, CLE_QUOTA_COPIES)).limit(1);
  const n = Number(p?.valeur);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

export async function poserLeBudget(base: Base, octets: number, par: string): Promise<void> {
  await base
    .insert(parametres)
    .values({ cle: CLE_QUOTA_COPIES, valeur: String(octets), modifiePar: par })
    .onConflictDoUpdate({ target: parametres.cle, set: { valeur: String(octets), modifiePar: par, modifieLe: new Date() } });
}

/** Ce que pèsent les fichiers encore là : scans et copies corrigées. */
export async function poidsDesCopies(base: Base): Promise<number> {
  const [[s], [c]] = await Promise.all([
    base.select({ o: sum(copiesDeposees.octets) }).from(copiesDeposees).where(isNull(copiesDeposees.supprimeLe)),
    base.select({ o: sum(copiesCorrigees.octets) }).from(copiesCorrigees).where(isNull(copiesCorrigees.supprimeLe))
  ]);
  return Number(s?.o ?? 0) + Number(c?.o ?? 0);
}

/** Un dépôt qui dépasserait le budget est refusé. */
export async function exigerLeBudget(base: Base, ajout: number): Promise<void> {
  const budget = await lireLeBudget(base);
  if (budget !== null && (await poidsDesCopies(base)) + ajout > budget) throw new CopieRefusee('budget_epuise');
}

export interface DevoirAvecCopies {
  id: string;
  titre: string;
  espace: string | null;
  corrigees: number;
  enAttente: number;
  octets: number;
  /** Les scans des copies acceptées, gardés dans `Originaux` (lot 9) ; leur poids est compris dans `octets`. */
  originaux: number;
  octetsOriginaux: number;
  /** Le dernier dépôt, en instant ISO. */
  dernierDepot: string | null;
  /** Ses fichiers supprimés : il ne reste que le relevé. */
  supprimees: boolean;
}

/** Les devoirs qui ont des copies, les plus récents d'abord : pour la console. */
export async function lesDevoirsAvecCopies(base: Base): Promise<DevoirAvecCopies[]> {
  const [deposes, corriges] = await Promise.all([
    base
      .select({
        publicationId: copiesDeposees.publicationId,
        n: count(copiesDeposees.id),
        // Le poids des seuls scans encore là ; le dernier dépôt, de tous.
        vivants: sql<number>`coalesce(sum(${copiesDeposees.octets}) filter (where ${copiesDeposees.supprimeLe} is null), 0)`.mapWith(Number),
        vivantsN: sql<number>`count(*) filter (where ${copiesDeposees.supprimeLe} is null)`.mapWith(Number),
        dernier: max(copiesDeposees.deposeeLe)
      })
      .from(copiesDeposees)
      .groupBy(copiesDeposees.publicationId),
    base
      .select({ publicationId: copiesCorrigees.publicationId, n: count(), vivants: sum(copiesCorrigees.octets).mapWith(Number), supprimees: count(copiesCorrigees.supprimeLe) })
      .from(copiesCorrigees)
      .groupBy(copiesCorrigees.publicationId)
  ]);
  const scansAttente = await base
    .select({ publicationId: copiesDeposees.publicationId, noeud: copiesDeposees.noeud, octets: copiesDeposees.octets })
    .from(copiesDeposees)
    .where(isNull(copiesDeposees.supprimeLe));
  const corrigeesDe = new Set((await base.select({ scan: copiesCorrigees.scan }).from(copiesCorrigees)).map((c) => c.scan));
  const ids = [...new Set([...deposes.map((d) => d.publicationId), ...corriges.map((c) => c.publicationId)])];
  if (!ids.length) return [];
  const pubs = await base
    .select({ id: lmsPublications.id, titre: lmsPublications.titre, espace: lmsPublications.espace, creeeLe: lmsPublications.creeeLe })
    .from(lmsPublications)
    .where(inArray(lmsPublications.id, ids))
    .orderBy(desc(lmsPublications.creeeLe));
  return pubs.map((p) => {
    const d = deposes.find((x) => x.publicationId === p.id);
    const c = corriges.find((x) => x.publicationId === p.id);
    const corrigees = Number(c?.n ?? 0);
    const originaux = scansAttente.filter((s) => s.publicationId === p.id && corrigeesDe.has(s.noeud));
    return {
      id: p.id,
      titre: p.titre,
      espace: p.espace,
      corrigees,
      enAttente: scansAttente.filter((s) => s.publicationId === p.id && !corrigeesDe.has(s.noeud)).length,
      octets: Number(d?.vivants ?? 0) + Number(c?.vivants ?? 0),
      originaux: originaux.length,
      octetsOriginaux: originaux.reduce((t, s) => t + Number(s.octets), 0),
      dernierDepot: d?.dernier ? new Date(d.dernier).toISOString() : null,
      supprimees: corrigees + Number(d?.n ?? 0) > 0 && Number(c?.supprimees ?? 0) === corrigees && !Number(d?.vivantsN ?? 0)
    };
  });
}

/**
 * **Supprimer les copies d'un devoir** : tout le dossier `Copies` de la
 * publication et ses originaux, par le compte des tâches. Les lignes
 * restent, marquées.
 */
export async function supprimerLesCopies(base: Base, ecrire: StalwartCredentials, lmsId: string, publicationId: string): Promise<number> {
  const [pub] = await base.select({ dossier: lmsPublications.dossier, compte: lmsPublications.compte }).from(lmsPublications).where(eq(lmsPublications.id, publicationId));
  if (!pub) throw new CopieRefusee('copie_inconnue');
  const compte = pub.compte ?? lmsId;
  let supprimes = 0;
  if (pub.dossier) {
    const noeuds = await sousArbre(ecrire, compte, pub.dossier);
    const dossiers = noeuds.filter((n) => n.parentId === pub.dossier && n.name === DOSSIER_DES_COPIES && !n.blobId).map((n) => n.id);
    supprimes = noeuds.filter((n) => n.blobId && dossiers.includes(n.parentId ?? '')).length;
    await supprimer(ecrire, compte, dossiers);
  }
  supprimes += await supprimerLesOriginaux(base, ecrire, lmsId, publicationId);
  const le = new Date();
  await base.update(copiesDeposees).set({ supprimeLe: le }).where(and(eq(copiesDeposees.publicationId, publicationId), isNull(copiesDeposees.supprimeLe)));
  await base.update(copiesCorrigees).set({ supprimeLe: le }).where(and(eq(copiesCorrigees.publicationId, publicationId), isNull(copiesCorrigees.supprimeLe)));
  return supprimes;
}
