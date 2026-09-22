/**
 * **Le jeton d'accès au bulletin — un lien à usage unique** (chantier 0.04,
 * lot 9, §3 du plan : « le document jamais servi depuis une adresse
 * devinable — un jeton à usage unique, qui expire, lié à la session »).
 *
 * **La direction pose, l'élève consomme depuis son propre compte.** Le jeton
 * ne remplace pas la connexion : il restreint, en plus du rôle, *lequel* des
 * bulletins d'un conseil un compte élève peut ouvrir, une fois, avant
 * expiration.
 */
import { and, eq, gt, isNull } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { bulletinsJetons } from '@/db/schema';

type Base = ReturnType<typeof baseSis>;

/**
 * **Soixante-douze heures.** Assez pour que la direction pose le jeton et le
 * remette — en main propre, en attendant que le chantier 0.04.1 décide d'un
 * canal — sans qu'il traîne indéfiniment si la remise n'a jamais lieu.
 */
export const JETON_DUREE_MS = 72 * 60 * 60 * 1000;

/**
 * **Poser un jeton — et retirer ceux qui restaient.**
 *
 * Au plus un jeton vivant par (conseil, élève) : en reposer un invalide les
 * précédents encore valables, sans quoi plusieurs liens à usage unique
 * resteraient ouverts pour le même bulletin — la garantie même que le jeton
 * existe pour tenir.
 */
export async function poserJetonDeBulletin(
  base: Base,
  { conseilId, personneId, creePar }: { conseilId: string; personneId: string; creePar: string | null }
): Promise<{ valeur: string; expireLe: Date }> {
  const expireLe = new Date(Date.now() + JETON_DUREE_MS);
  const valeur = crypto.randomUUID();

  await base.transaction(async (tx) => {
    await tx
      .delete(bulletinsJetons)
      .where(
        and(
          eq(bulletinsJetons.conseilId, conseilId),
          eq(bulletinsJetons.personneId, personneId),
          isNull(bulletinsJetons.consommeLe)
        )
      );

    await tx.insert(bulletinsJetons).values({
      id: crypto.randomUUID(),
      valeur,
      conseilId,
      personneId,
      creePar,
      expireLe
    });
  });

  return { valeur, expireLe };
}

/**
 * **Consommer un jeton — une seule fois, atomiquement.**
 *
 * Un `UPDATE` conditionné à `consomme_le IS NULL` et à l'expiration : deux
 * appels concurrents (un double clic, une relecture du lien) ne peuvent faire
 * réussir que le premier, l'autre ne trouvant plus rien à mettre à jour. Un
 * jeton posé pour quelqu'un d'autre ne matche pas non plus : `personneId` est
 * celui du compte qui appelle, jamais un identifiant lu dans l'URL.
 *
 * `null` pour tout ce qui échoue — introuvable, expiré, déjà consommé, ou
 * posé pour un autre élève —, sans distinction : le refus ne dit pas lequel
 * de ces cas s'est produit.
 */
export async function consommerJetonDeBulletin(
  base: Base,
  { valeur, personneId }: { valeur: string; personneId: string }
): Promise<{ conseilId: string; personneId: string } | null> {
  const [jeton] = await base
    .update(bulletinsJetons)
    .set({ consommeLe: new Date() })
    .where(
      and(
        eq(bulletinsJetons.valeur, valeur),
        eq(bulletinsJetons.personneId, personneId),
        isNull(bulletinsJetons.consommeLe),
        gt(bulletinsJetons.expireLe, new Date())
      )
    )
    .returning({ conseilId: bulletinsJetons.conseilId, personneId: bulletinsJetons.personneId });

  return jeton ?? null;
}

/**
 * **Restaurer un jeton consommé sans avoir pu servir le PDF.**
 *
 * La consommation précède la composition : c'est elle qui garantit qu'une
 * relecture concurrente du même lien ne peut réussir qu'une fois. Mais une
 * panne de composition ne doit pas coûter à l'élève son unique lien pour un
 * problème qui n'est pas le sien — on rend donc le jeton utilisable si rien
 * n'a réellement été remis.
 */
export async function restaurerJetonDeBulletin(base: Base, valeur: string): Promise<void> {
  await base.update(bulletinsJetons).set({ consommeLe: null }).where(eq(bulletinsJetons.valeur, valeur));
}
