import { and, eq, sql } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { wopiVerrous } from '@/db/schema';

/**
 * **Les verrous d'un document ouvert dans l'éditeur** (chantier 0.50, lot 2).
 *
 * Un FileNode n'a pas de verrou : le socle les tient (`wopi_verrous`). La
 * règle est celle de WOPI (Microsoft, *Lock*, *RefreshLock*, *Unlock*,
 * *GetLock*, *PutFile*), à laquelle OnlyOffice se tient :
 *
 * - un verrou dure **trente minutes**, et se prolonge ;
 * - qui ne présente pas le verrou en place reçoit **409**, avec le verrou en
 *   place dans `X-WOPI-Lock` (vide s'il n'y en a pas) ;
 * - un document **non verrouillé** ne s'écrit que s'il est vide (la
 *   création d'un document neuf).
 *
 * Fonction pure : le verrou en place arrive déjà débarrassé de ce qui a
 * expiré ; la route applique ce qu'elle rend, dans une transaction.
 */

export const DUREE_DU_VERROU_MINUTES = 30;
/** La longueur maximale d'un verrou WOPI. */
export const LONGUEUR_MAX_DU_VERROU = 1024;

export type OperationDeVerrou = 'LOCK' | 'UNLOCK' | 'REFRESH_LOCK' | 'GET_LOCK';

export interface Demande {
  operation: OperationDeVerrou | 'PUT';
  /** `X-WOPI-Lock` de la requête. */
  verrou: string;
  /** `X-WOPI-OldLock` : *UnlockAndRelock*. */
  ancien?: string;
  /** La taille du document, pour PutFile sans verrou. */
  taille?: number;
}

export type Effet = { genre: 'aucun' } | { genre: 'poser'; verrou: string } | { genre: 'prolonger' } | { genre: 'retirer' };

export interface Reponse {
  statut: 200 | 400 | 409;
  /** `X-WOPI-Lock` à rendre : sur un 409 et sur GetLock seulement. */
  enTete?: string;
  effet: Effet;
}

const AUCUN: Effet = { genre: 'aucun' };
const conflit = (enPlace: string | null): Reponse => ({ statut: 409, enTete: enPlace ?? '', effet: AUCUN });

export function deciderDuVerrou(enPlace: string | null, d: Demande): Reponse {
  if (d.operation === 'GET_LOCK') return { statut: 200, enTete: enPlace ?? '', effet: AUCUN };

  if (d.operation === 'PUT') {
    if (enPlace === null) return (d.taille ?? -1) === 0 ? { statut: 200, effet: AUCUN } : conflit(null);
    return d.verrou === enPlace ? { statut: 200, effet: AUCUN } : conflit(enPlace);
  }

  if (!d.verrou || d.verrou.length > LONGUEUR_MAX_DU_VERROU) return { statut: 400, effet: AUCUN };

  switch (d.operation) {
    case 'LOCK':
      if (d.ancien !== undefined) {
        // UnlockAndRelock : l'ancien verrou doit être celui en place.
        return enPlace !== null && d.ancien === enPlace ? { statut: 200, effet: { genre: 'poser', verrou: d.verrou } } : conflit(enPlace);
      }
      if (enPlace === null) return { statut: 200, effet: { genre: 'poser', verrou: d.verrou } };
      return d.verrou === enPlace ? { statut: 200, effet: { genre: 'prolonger' } } : conflit(enPlace);
    case 'REFRESH_LOCK':
      return enPlace !== null && d.verrou === enPlace ? { statut: 200, effet: { genre: 'prolonger' } } : conflit(enPlace);
    case 'UNLOCK':
      return enPlace !== null && d.verrou === enPlace ? { statut: 200, effet: { genre: 'retirer' } } : conflit(enPlace);
  }
}

/**
 * **Appliquer une demande** au verrou d'un document, dans une transaction :
 * la ligne naît libre si elle manque, puis se tient (`FOR UPDATE`) le temps
 * de décider — deux poses simultanées ne passent pas toutes deux. Le temps
 * se compte dans la base.
 */
export async function appliquerAuVerrou(compte: string, fichier: string, demande: Demande): Promise<Reponse> {
  const ici = and(eq(wopiVerrous.compte, compte), eq(wopiVerrous.fichier, fichier));
  return baseSis().transaction(async (tx) => {
    await tx.insert(wopiVerrous).values({ compte, fichier }).onConflictDoNothing();
    const [ligne] = await tx
      .select({ verrou: sql<string | null>`case when ${wopiVerrous.expireLe} > now() then ${wopiVerrous.verrou} end` })
      .from(wopiVerrous)
      .where(ici)
      .for('update');
    const reponse = deciderDuVerrou(ligne?.verrou ?? null, demande);
    const expire = sql`now() + make_interval(mins => ${sql.raw(String(DUREE_DU_VERROU_MINUTES))})`;
    if (reponse.effet.genre === 'poser') await tx.update(wopiVerrous).set({ verrou: reponse.effet.verrou, expireLe: expire }).where(ici);
    if (reponse.effet.genre === 'prolonger') await tx.update(wopiVerrous).set({ expireLe: expire }).where(ici);
    if (reponse.effet.genre === 'retirer') await tx.update(wopiVerrous).set({ verrou: null, expireLe: null }).where(ici);
    return reponse;
  });
}

/**
 * **Le document est-il ouvert dans l'éditeur ?** Un verrou en place, non
 * expiré. OnlyOffice le lève après avoir écrit le document (*PutFile*, puis
 * *Unlock*) : tant qu'il tient, ce qu'on lit du document peut précéder les
 * dernières modifications.
 */
export async function estVerrouille(compte: string, fichier: string): Promise<boolean> {
  const [ligne] = await baseSis()
    .select({ verrouille: sql<boolean>`${wopiVerrous.verrou} is not null and ${wopiVerrous.expireLe} > now()` })
    .from(wopiVerrous)
    .where(and(eq(wopiVerrous.compte, compte), eq(wopiVerrous.fichier, fichier)));
  return !!ligne?.verrouille;
}
