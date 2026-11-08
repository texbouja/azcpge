import { jetonAuNomDe } from '@/lib/identite/jeton';
import { stalwartInterne } from '@/lib/identite/mode';
import { and, eq, inArray, isNotNull, isNull, sql } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type * as schema from '@/db/schema';
import { lmsPublications, lmsPublicationsCohortes } from '@/db/schema';
import { type Droits, LECTURE, lirePartages, modifier, tousLesNoeuds } from '@/lib/lms/fichiers';
import { appliquerLePartage, estVisible, partageDe, type Contexte, surSonCompte } from '@/lib/lms/publications';
import { logger } from '@/lib/logger';

type Base = PostgresJsDatabase<typeof schema>;

/**
 * **Le partage d'une archive** (chantier 0.20.1, lot 5). Une publication
 * adressée à des activités toutes passées leur fin se lit encore, et ne
 * s'écrit plus : le LMS le refuse aussitôt ; dans Stalwart, chacun de ses
 * destinataires passe en lecture — auteur compris — **au prochain geste de
 * l'auteur** (Sadik, 28 sept.). Le socle agit toujours au nom de quelqu'un :
 * au terme, personne n'agit, et aucune clé ne vit une année pour cela.
 *
 * Mesuré le 28 sept. : l'auteur rabat lui-même son partage ; ses pièces ne
 * se renomment plus ; il peut encore ajouter au dossier, qui hérite du droit
 * de la catégorie (un niveau) — le LMS ne montre pas ce qu'il n'a pas posé.
 */

/** Chaque destinataire, en lecture. */
export function enLecture(partage: Record<string, Droits>): Record<string, Droits> {
  return Object.fromEntries(Object.keys(partage).map((k) => [k, LECTURE]));
}

/** Le nœud et tout ce qu'il contient. */
export function arbreDe(noeuds: ReadonlyArray<{ id: string; parentId: string | null }>, racine: string): string[] {
  const enfants = new Map<string, string[]>();
  for (const n of noeuds) if (n.parentId) enfants.set(n.parentId, [...(enfants.get(n.parentId) ?? []), n.id]);
  const arbre: string[] = [];
  const pile = [racine];
  while (pile.length) {
    const id = pile.pop() as string;
    arbre.push(id);
    pile.push(...(enfants.get(id) ?? []));
  }
  return arbre;
}

/** Les publications de l'auteur devenues archives, dont le partage n'est pas encore rabattu. */
export async function aRabattre(base: Base, auteur: string, aujourdhui: string) {
  return base
    .select({ id: lmsPublications.id, dossier: lmsPublications.dossier, compte: lmsPublications.compte })
    .from(lmsPublications)
    .where(
      and(
        eq(lmsPublications.auteur, auteur),
        isNull(lmsPublications.partageArchiveLe),
        isNotNull(lmsPublications.dossier),
        isNull(lmsPublications.espace),
        sql`exists (select 1 from lms_publications_cohortes pc where pc.publication_id = ${lmsPublications.id})`,
        sql`not exists (select 1 from lms_publications_classes pl where pl.publication_id = ${lmsPublications.id})`,
        sql`not exists (select 1 from lms_publications_cohortes pc join cohortes c on c.id = pc.cohorte_id
                        where pc.publication_id = ${lmsPublications.id} and c.fin_le >= ${aujourdhui})`
      )
    );
}

const enCours = new Set<string>();

/** Rabat le partage des archives de l'auteur ; une erreur se consigne et se retente à la visite suivante. */
export async function rabattreLesArchives(ctx: Contexte, auteur: string, aujourdhui: string): Promise<number> {
  if (enCours.has(auteur)) return 0;
  enCours.add(auteur);
  try {
    const publications = await aRabattre(ctx.base, auteur, aujourdhui);
    if (publications.length === 0) return 0;
    // Chaque dossier dans son compte : `lms`, ou chez l'auteur (0.42, lot 10.3).
    const lus = new Map<string, Awaited<ReturnType<typeof tousLesNoeuds>>>();
    let faites = 0;
    for (const p of publications) {
      try {
        const c = surSonCompte(ctx, p);
        if (!lus.has(c.lmsId)) lus.set(c.lmsId, await tousLesNoeuds(c.creds, c.lmsId));
        const ids = arbreDe(lus.get(c.lmsId) ?? [], p.dossier as string);
        const partages = await lirePartages(c.creds, c.lmsId, ids);
        const update = Object.fromEntries(
          [...partages].filter(([, sw]) => Object.keys(sw).length > 0).map(([id, sw]) => [id, { shareWith: enLecture(sw) }])
        );
        await modifier(c.creds, c.lmsId, update);
        await ctx.base.update(lmsPublications).set({ partageArchiveLe: new Date() }).where(eq(lmsPublications.id, p.id));
        faites++;
      } catch (error) {
        logger.warn('LMS : le partage d’une archive n’a pas été rabattu', { publication: p.id, error: error instanceof Error ? error.message : 'inconnu' });
      }
    }
    return faites;
  } finally {
    enCours.delete(auteur);
  }
}

/**
 * **Rouvrir une archive** (0.20.9) — une activité dont la fin se repousse
 * au-delà d'aujourd'hui rend à ses publications rabattues leur partage
 * entier, auteur compris, pièces comprises. Au nom du compte des tâches : l'auteur, passé en
 * lecture, ne peut plus le reposer lui-même. Rend le nombre de publications
 * rouvertes.
 */
export async function rouvrirLesArchives(ctx: Contexte, cohorteId: string): Promise<number> {
  const liees = ctx.base
    .select({ id: lmsPublicationsCohortes.publicationId })
    .from(lmsPublicationsCohortes)
    .where(eq(lmsPublicationsCohortes.cohorteId, cohorteId));
  const publications = await ctx.base
    .select()
    .from(lmsPublications)
    .where(and(isNotNull(lmsPublications.partageArchiveLe), inArray(lmsPublications.id, liees)));
  if (!publications.length) return 0;
  const lus = new Map<string, Awaited<ReturnType<typeof tousLesNoeuds>>>();
  let faites = 0;
  for (const p of publications) {
    // Chez son auteur (0.42, lot 10.4), le compte des tâches n'y écrit pas : la réouverture se fait en son nom.
    const sien = p.compte
      ? { ...ctx, creds: { serverUrl: stalwartInterne(), authHeader: `Bearer ${(await jetonAuNomDe(p.auteur, 'lms-archives')).jeton}`, username: p.auteur, hasSessionCookie: false, slot: 0, trusted: true } }
      : ctx;
    await appliquerLePartage(sien, p.id, estVisible(p));
    // Les pièces, rabattues avec le dossier, reprennent le leur : le titulaire et l'écriture (journal 0.20.1).
    const c = surSonCompte(sien, p);
    if (!lus.has(c.lmsId)) lus.set(c.lmsId, await tousLesNoeuds(c.creds, c.lmsId));
    const pieces = arbreDe(lus.get(c.lmsId) ?? [], p.dossier as string).filter((id) => id !== p.dossier);
    const partages = await lirePartages(c.creds, c.lmsId, pieces);
    const { shareWith } = await partageDe(c, p, false);
    await modifier(c.creds, c.lmsId, Object.fromEntries([...partages].filter(([, sw]) => Object.keys(sw).length > 0).map(([id]) => [id, { shareWith }])));
    await ctx.base.update(lmsPublications).set({ partageArchiveLe: null }).where(eq(lmsPublications.id, p.id));
    faites++;
  }
  return faites;
}
