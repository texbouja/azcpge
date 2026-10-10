import { and, asc, eq, inArray, isNotNull } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type * as schema from '@/db/schema';
import { cohortesNatures, cohortesSeries, lmsCategories } from '@/db/schema';
import { COULEURS_DE_NATURE } from '@/lib/lms/natures-couleurs';

/**
 * **Les natures des activités** (chantier 0.20.3) — celles que les
 * professeurs donnent à leurs activités : *Renforcement*, *Atelier*… Chacune
 * a **sa catégorie** — nom, abrégé, couleur —, celle de toute publication de
 * ses activités. Superstaff et sisadmin@ les tiennent, dans *Paramètres* ;
 * qui en veut une autre la demande (Sadik, 10 oct.).
 *
 * Les natures officielles (colle, simulation, TP) ne sont pas d'ici : la
 * direction les forme dans Scolarité.
 */
type Base = PostgresJsDatabase<typeof schema>;

export interface NatureDActivite {
  id: string;
  nom: string;
  abrege: string | null;
  couleur: string | null;
  /** Une série au moins la porte : elle ne se retire plus. */
  utilisee: boolean;
}

const NOM_MAX = 40;
const ABREGE_MAX = 3;

/** L'identifiant d'une nature, tiré de son nom : sans accent, en minuscules. Pur. */
export function identifiantDeNature(nom: string, pris: ReadonlySet<string>): string {
  const base =
    nom
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 30) || 'nature';
  if (!pris.has(base)) return base;
  for (let i = 2; ; i++) if (!pris.has(`${base}-${i}`)) return `${base}-${i}`;
}

export async function lireLesNatures(base: Base): Promise<NatureDActivite[]> {
  const [lignes, servies] = await Promise.all([
    base
      .select({ id: cohortesNatures.id, nom: lmsCategories.nom, abrege: lmsCategories.abrege, couleur: lmsCategories.couleur })
      .from(cohortesNatures)
      .innerJoin(lmsCategories, eq(lmsCategories.nature, cohortesNatures.id))
      .where(eq(cohortesNatures.officielle, false))
      .orderBy(asc(lmsCategories.rang)),
    base.selectDistinct({ nature: cohortesSeries.nature }).from(cohortesSeries)
  ]);
  const utilisees = new Set(servies.map((s) => s.nature));
  return lignes.map((l) => ({ ...l, utilisee: utilisees.has(l.id) }));
}

export class NaturesRefusees extends Error {
  constructor(readonly code: 'nom_invalide' | 'nom_double' | 'nature_utilisee', readonly nom?: string) {
    super(code);
  }
}

/**
 * **La liste, réécrite** : l'ordre est celui reçu ; une nature sans `id`
 * naît, avec sa catégorie ; une nature absente se retire, si aucune série
 * ne la porte.
 */
export async function ecrireLesNatures(base: Base, voulues: Array<{ id?: string; nom: string; abrege?: string | null; couleur?: string | null }>): Promise<void> {
  const propres = voulues.map((v) => ({
    id: v.id,
    nom: v.nom.trim().slice(0, NOM_MAX),
    abrege: v.abrege?.trim().slice(0, ABREGE_MAX) || null,
    couleur: COULEURS_DE_NATURE.includes(v.couleur as (typeof COULEURS_DE_NATURE)[number]) ? (v.couleur as string) : 'gray'
  }));
  const vide = propres.find((v) => !v.nom);
  if (vide) throw new NaturesRefusees('nom_invalide');
  const noms = propres.map((v) => v.nom.toLocaleLowerCase('fr'));
  const double = propres.find((v, i) => noms.indexOf(v.nom.toLocaleLowerCase('fr')) !== i);
  if (double) throw new NaturesRefusees('nom_double', double.nom);

  await base.transaction(async (tx) => {
    const actuelles = await lireLesNatures(tx as unknown as Base);
    const gardees = new Set(propres.map((v) => v.id).filter((id): id is string => !!id && actuelles.some((a) => a.id === id)));
    const retirees = actuelles.filter((a) => !gardees.has(a.id));
    const prise = retirees.find((r) => r.utilisee);
    if (prise) throw new NaturesRefusees('nature_utilisee', prise.nom);
    if (retirees.length) {
      // La catégorie suit la nature (`ON DELETE CASCADE`).
      await tx.delete(cohortesNatures).where(and(inArray(cohortesNatures.id, retirees.map((r) => r.id)), eq(cohortesNatures.officielle, false)));
    }
    const pris = new Set((await tx.select({ id: cohortesNatures.id }).from(cohortesNatures)).map((n) => n.id));
    const idsCategories = new Set((await tx.select({ id: lmsCategories.id }).from(lmsCategories)).map((c) => c.id));
    // Les rangs sont uniques : écartés d'abord, pour qu'un échange de places ne heurte pas la contrainte.
    const siennes = await tx.select({ id: lmsCategories.id }).from(lmsCategories).where(isNotNull(lmsCategories.nature));
    for (const [i, c] of siennes.entries()) await tx.update(lmsCategories).set({ rang: 2000 + i }).where(eq(lmsCategories.id, c.id));
    for (const [i, v] of propres.entries()) {
      const rang = 101 + i;
      if (v.id && gardees.has(v.id)) {
        await tx.update(lmsCategories).set({ nom: v.nom, abrege: v.abrege, couleur: v.couleur, rang }).where(eq(lmsCategories.nature, v.id));
        continue;
      }
      const id = identifiantDeNature(v.nom, pris);
      pris.add(id);
      let categorie = `nature-${id}`;
      for (let n = 2; idsCategories.has(categorie); n++) categorie = `nature-${id}-${n}`;
      idsCategories.add(categorie);
      await tx.insert(cohortesNatures).values({ id, officielle: false, evaluee: true, droitMembres: 'lire', droitAnimateurs: 'editer' });
      await tx.insert(lmsCategories).values({ id: categorie, nom: v.nom, abrege: v.abrege, couleur: v.couleur, rang, nature: id });
    }
  });
}

/** La catégorie d'une nature : celle de toute publication de ses activités. */
export async function categorieDeLaNature(base: Base, nature: string): Promise<string | null> {
  const [c] = await base.select({ id: lmsCategories.id }).from(lmsCategories).where(eq(lmsCategories.nature, nature)).limit(1);
  return c?.id ?? null;
}
