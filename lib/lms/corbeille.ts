import { and, desc, eq, lt, sql, type SQL } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type * as schema from '@/db/schema';
import { lmsCorbeille } from '@/db/schema';

type Base = PostgresJsDatabase<typeof schema>;
type Transaction = Parameters<Parameters<Base['transaction']>[0]>[0];

/**
 * **La corbeille des publications** (0.42, lot 8 ; Sadik, 3 nov. : « la
 * corbeille, 30 jours ») — une publication supprimée au LMS y garde ce
 * qu'elle était en base, table par table ; son dossier reste au Drive, à son
 * auteur seul (`supprimerPublication`). *Rétablir* réinsère tout tel quel ;
 * au terme, la ligne s'efface et le dossier se range à part.
 */
export const JOURS_DE_CORBEILLE = 30;

/**
 * Les tables d'une publication, **dans l'ordre où elles se réinsèrent** : une
 * ligne ne vient qu'après celles qu'elle désigne. Chacune dit comment choisir
 * les lignes de la publication.
 */
const TABLES: ReadonlyArray<readonly [string, (id: string) => SQL]> = [
  ['lms_publications', (id) => sql`id = ${id}`],
  ['lms_publications_classes', (id) => sql`publication_id = ${id}`],
  ['lms_publications_cohortes', (id) => sql`publication_id = ${id}`],
  ['lms_droits', (id) => sql`publication_id = ${id}`],
  ['lms_pieces', (id) => sql`publication_id = ${id}`],
  ['lms_conversions', (id) => sql`piece_id IN (SELECT id FROM lms_pieces WHERE publication_id = ${id})`],
  ['lms_documents_publies', (id) => sql`publication_id = ${id}`],
  ['fils', (id) => sql`nature = 'publication' AND objet_id = ${id}`],
  ['fils_messages', (id) => sql`fil_id IN (SELECT id FROM fils WHERE nature = 'publication' AND objet_id = ${id})`],
  ['fils_avis', (id) => sql`fil_id IN (SELECT id FROM fils WHERE nature = 'publication' AND objet_id = ${id})`]
];

/** Ce que la publication est en base, table par table. Dans la transaction qui la supprime, avant. */
export async function instantaneDe(tx: Transaction | Base, publicationId: string): Promise<Record<string, unknown[]>> {
  const contenu: Record<string, unknown[]> = {};
  for (const [table, filtre] of TABLES) {
    const lignes = (await tx.execute(
      sql`SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) AS l FROM ${sql.raw(table)} t WHERE ${filtre(publicationId)}`
    )) as unknown as Array<{ l: unknown[] }>;
    contenu[table] = lignes[0]?.l ?? [];
  }
  return contenu;
}

/** La publication mise à la corbeille : son instantané, dans la transaction qui la supprime. */
export async function mettreALaCorbeille(
  tx: Transaction,
  pub: { id: string; auteur: string; espace: string | null; titre: string; dossier: string | null }
): Promise<void> {
  const contenu = await instantaneDe(tx, pub.id);
  await tx
    .insert(lmsCorbeille)
    .values({ publicationId: pub.id, auteur: pub.auteur.toLowerCase(), espace: pub.espace, titre: pub.titre, dossier: pub.dossier, contenu })
    .onConflictDoUpdate({ target: lmsCorbeille.publicationId, set: { contenu, supprimeeLe: new Date() } });
}

/** Chaque table reprend ses lignes, dans l'ordre où elles se désignent. */
export async function reinserer(tx: Transaction, contenu: Record<string, unknown[]>): Promise<void> {
  for (const [table] of TABLES) {
    const lignes = contenu[table] ?? [];
    if (!lignes.length) continue;
    await tx.execute(sql`INSERT INTO ${sql.raw(table)} SELECT * FROM jsonb_populate_recordset(NULL::${sql.raw(table)}, ${JSON.stringify(lignes)}::jsonb)`);
  }
}

export class RetablissementRefuse extends Error {
  constructor(readonly code: 'introuvable' | 'expiree') {
    super(code);
    this.name = 'RetablissementRefuse';
  }
}

/**
 * **Rétablir** : chaque table reprend ses lignes, dans l'ordre, et la
 * corbeille les oublie. Rend la publication telle qu'elle était, pour que
 * l'appelant repose son partage.
 */
export async function retablir(base: Base, publicationId: string, auteur: string, maintenant: Date): Promise<{ dossier: string | null }> {
  const [ligne] = await base
    .select()
    .from(lmsCorbeille)
    .where(and(eq(lmsCorbeille.publicationId, publicationId), eq(lmsCorbeille.auteur, auteur.toLowerCase())))
    .limit(1);
  if (!ligne) throw new RetablissementRefuse('introuvable');
  if (maintenant.getTime() - ligne.supprimeeLe.getTime() > JOURS_DE_CORBEILLE * 86_400_000) throw new RetablissementRefuse('expiree');
  await base.transaction(async (tx) => {
    await reinserer(tx, ligne.contenu);
    await tx.delete(lmsCorbeille).where(eq(lmsCorbeille.publicationId, publicationId));
  });
  return { dossier: ligne.dossier };
}

/** La corbeille d'un auteur : le plus récent d'abord. */
export async function corbeilleDe(base: Base, auteur: string) {
  return base
    .select({ id: lmsCorbeille.publicationId, titre: lmsCorbeille.titre, espace: lmsCorbeille.espace, supprimeeLe: lmsCorbeille.supprimeeLe })
    .from(lmsCorbeille)
    .where(eq(lmsCorbeille.auteur, auteur.toLowerCase()))
    .orderBy(desc(lmsCorbeille.supprimeeLe));
}

/** Ce que le terme a atteint. */
export async function echues(base: Base, maintenant: Date) {
  return base
    .select({
      id: lmsCorbeille.publicationId,
      titre: lmsCorbeille.titre,
      dossier: lmsCorbeille.dossier,
      auteur: lmsCorbeille.auteur,
      chezLui: sql<boolean>`(${lmsCorbeille.contenu} -> 'lms_publications' -> 0 ->> 'compte') IS NOT NULL`
    })
    .from(lmsCorbeille)
    .where(lt(lmsCorbeille.supprimeeLe, new Date(maintenant.getTime() - JOURS_DE_CORBEILLE * 86_400_000)));
}
