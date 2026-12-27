/**
 * **Les originaux des copies** (0.99, lot 9 ; Sadik, 24 déc. 2026) — le
 * scan d'une copie acceptée, déjà allégé au dépôt, n'est plus supprimé : il
 * rejoint `Originaux/<devoir>`, à la racine du compte `lms`, pour qu'une
 * correction se refasse sur ce que l'élève a rendu. Le dossier n'est partagé
 * qu'avec le compte des tâches, comme la racine du Mur : aucun membre ne le
 * voit, ni dans l'espace commun ni dans *Files*. Stalwart recopie sur un
 * nœud, à sa création, le partage de son dossier, et un déplacement ne le
 * retire pas (éprouvé le 24 déc. 2026, v0.16.24) : le scan reçoit donc celui
 * de son nouveau dossier, sans quoi l'auteur et le groupe de l'espace le
 * verraient encore.
 *
 * Il se supprime par intention, une fois la correction close : depuis la
 * console, devoir par devoir, ou avec les copies du devoir. Un original
 * garde sa ligne de dépôt (`copies_deposees`) tant qu'il est là : il pèse
 * sur le budget des copies.
 */
import { and, eq, inArray, isNull } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { copiesCorrigees, copiesDeposees, lmsDossiers, lmsPublications } from '@/db/schema';
import { creer, lireNoeuds, lirePartages, modifier, nomLibre, sousArbre, supprimer, TOUT } from '@/lib/lms/fichiers';
import { principaux } from '@/lib/lms/publications';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';

type Base = ReturnType<typeof baseSis>;

export const DOSSIER_DES_ORIGINAUX = 'Originaux';
const CLE_RACINE = 'copies-originaux:racine';
const cleDuDevoir = (publicationId: string) => `copies-originaux:${publicationId}`;

async function noeudTenu(base: Base, ecrire: StalwartCredentials, lmsId: string, cle: string): Promise<string | null> {
  const [l] = await base.select({ noeud: lmsDossiers.noeud }).from(lmsDossiers).where(eq(lmsDossiers.cle, cle)).limit(1);
  return l && (await lireNoeuds(ecrire, lmsId, [l.noeud])).length ? l.noeud : null;
}

async function tenir(base: Base, cle: string, noeud: string) {
  await base.insert(lmsDossiers).values({ cle, noeud }).onConflictDoUpdate({ target: lmsDossiers.cle, set: { noeud } });
}

/** `Originaux/<devoir>`, créé au besoin ; la racine au seul compte des tâches. */
async function dossierDuDevoir(base: Base, ecrire: StalwartCredentials, lmsId: string, publicationId: string): Promise<string> {
  const tenu = await noeudTenu(base, ecrire, lmsId, cleDuDevoir(publicationId));
  if (tenu) return tenu;
  let racine = await noeudTenu(base, ecrire, lmsId, CLE_RACINE);
  if (!racine) {
    const moi = ecrire.username.toLowerCase();
    const titulaire = (await principaux(ecrire, [moi])).get(moi);
    if (!titulaire) throw new Error('le compte des tâches est sans principal');
    [racine] = await creer(ecrire, lmsId, [{ name: DOSSIER_DES_ORIGINAUX, parentId: null, shareWith: { [titulaire]: TOUT } }]);
    await tenir(base, CLE_RACINE, racine);
  }
  const [pub] = await base.select({ titre: lmsPublications.titre }).from(lmsPublications).where(eq(lmsPublications.id, publicationId));
  const [dossier] = await creer(ecrire, lmsId, [{ name: nomLibre(await sousArbre(ecrire, lmsId, racine), racine, pub?.titre ?? publicationId), parentId: racine }]);
  await tenir(base, cleDuDevoir(publicationId), dossier);
  return dossier;
}

/** **Ranger l'original** d'une copie acceptée : son nœud quitte `Copies` pour `Originaux/<devoir>`, et en prend le partage. */
export async function rangerLOriginal(base: Base, ecrire: StalwartCredentials, lmsId: string, publicationId: string, noeud: string): Promise<void> {
  const dossier = await dossierDuDevoir(base, ecrire, lmsId, publicationId);
  const partage = (await lirePartages(ecrire, lmsId, [dossier])).get(dossier) ?? {};
  await modifier(ecrire, lmsId, { [noeud]: { parentId: dossier, shareWith: partage } });
  const apres = (await lirePartages(ecrire, lmsId, [noeud])).get(noeud) ?? {};
  if (JSON.stringify(Object.keys(apres).sort()) !== JSON.stringify(Object.keys(partage).sort())) throw new Error("l'original garde un partage de l'espace");
}

/** **Supprimer les originaux** d'un devoir : leur dossier, et leurs lignes de dépôt marquées. Rend leur nombre. */
export async function supprimerLesOriginaux(base: Base, ecrire: StalwartCredentials, lmsId: string, publicationId: string): Promise<number> {
  const scans = (await base.select({ scan: copiesCorrigees.scan }).from(copiesCorrigees).where(eq(copiesCorrigees.publicationId, publicationId))).flatMap((c) => (c.scan ? [c.scan] : []));
  const [l] = await base.select({ noeud: lmsDossiers.noeud }).from(lmsDossiers).where(eq(lmsDossiers.cle, cleDuDevoir(publicationId))).limit(1);
  if (l) await supprimer(ecrire, lmsId, [l.noeud]);
  await base.delete(lmsDossiers).where(eq(lmsDossiers.cle, cleDuDevoir(publicationId)));
  if (!scans.length) return 0;
  const marques = await base
    .update(copiesDeposees)
    .set({ supprimeLe: new Date() })
    .where(and(eq(copiesDeposees.publicationId, publicationId), inArray(copiesDeposees.noeud, scans), isNull(copiesDeposees.supprimeLe)))
    .returning({ id: copiesDeposees.id });
  return marques.length;
}
