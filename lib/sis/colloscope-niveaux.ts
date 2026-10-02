/**
 * **Les périodes de colle d'un niveau** (chantier 0.22, lot 3.1) — les
 * bornes que le staff pose, les périodes qui s'en calculent, et leur
 * publication dans l'Agenda.
 *
 * **Les mêmes lignes que l'Agenda** : une période de colle est une période
 * de nature `colloscope`, attachée aux classes du niveau. Publiée, elle se
 * corrige dans l'un comme dans l'autre écran, et **elle fait foi** — les
 * bornes ne servent plus qu'à la recalculer (Sadik, 27 sept.).
 */
import { and, asc, eq, inArray } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { classes, colloscopes, colloscopesBornes, periodes, periodesClasses } from '@/db/schema';
import { periodesDeColle, semainesDeColle, type Intervalle, retraitsDeColle } from '@/lib/sis/colles-dates';
import { NATURES_SANS_COLLE } from '@/lib/sis/colloscope-en-base';

type Base = ReturnType<typeof baseSis>;

export const NATURE_DE_LA_FENETRE = 'colloscope';

export interface NiveauDuColloscope {
  niveau: string;
  classeIds: string[];
  /** Les bornes gardées ; publiées, celles des périodes. */
  debutLe: string | null;
  finLe: string | null;
  /** Les périodes publiées dans l'Agenda : elles font foi. */
  periodes: Array<{ id: string; debutLe: string; finLe: string }>;
  /** Ce que les bornes gardées donnent. */
  calculees: Intervalle[];
  /** Les semaines de colle des périodes publiées, ou à défaut calculées. */
  semaines: number;
}

async function classesDuNiveau(base: Base, annee: string, niveau: string): Promise<string[]> {
  const l = await base
    .select({ id: classes.id })
    .from(classes)
    .where(and(eq(classes.annee, annee), eq(classes.niveau, niveau), eq(classes.demonstration, false)))
    .orderBy(asc(classes.nom));
  return l.map((c) => c.id);
}

/** Les périodes de ces natures attachées à l'une des classes, une fois chacune. */
async function periodesDesClasses(base: Base, annee: string, classeIds: string[], natures: string[]) {
  if (!classeIds.length) return [];
  const l = await base
    .selectDistinct({ id: periodes.id, debutLe: periodes.debutLe, finLe: periodes.finLe, type: periodes.type })
    .from(periodes)
    .innerJoin(periodesClasses, eq(periodesClasses.periodeId, periodes.id))
    .where(and(eq(periodes.annee, annee), inArray(periodes.type, natures), inArray(periodesClasses.classeId, classeIds)));
  return l.sort((a, b) => a.debutLe.localeCompare(b.debutLe));
}

const intervalles = (l: Array<{ debutLe: string; finLe: string }>): Intervalle[] => l.map((p) => ({ debut: p.debutLe, fin: p.finLe }));
/** Les exclusions, chacune retirant à sa façon (`retraitsDeColle`). */
const retraitsDe = (l: Array<{ debutLe: string; finLe: string; type: string }>): Intervalle[] =>
  retraitsDeColle(l.map((p) => ({ debut: p.debutLe, fin: p.finLe, type: p.type })));

/** Les niveaux qui ont au moins un colloscope cette année. */
export async function niveauxDuColloscope(base: Base, annee: string): Promise<NiveauDuColloscope[]> {
  const niveaux = await base
    .selectDistinct({ niveau: classes.niveau })
    .from(colloscopes)
    .innerJoin(classes, eq(classes.id, colloscopes.classeId))
    .where(eq(colloscopes.annee, annee))
    .orderBy(asc(classes.niveau));
  const bornes = await base.select().from(colloscopesBornes).where(eq(colloscopesBornes.annee, annee));

  return Promise.all(
    niveaux.map(async ({ niveau }) => {
      const classeIds = await classesDuNiveau(base, annee, niveau);
      const [publiees, retraits] = await Promise.all([
        periodesDesClasses(base, annee, classeIds, [NATURE_DE_LA_FENETRE]),
        periodesDesClasses(base, annee, classeIds, NATURES_SANS_COLLE)
      ]);
      const gardees = bornes.find((b) => b.niveau === niveau);
      const calculees = gardees ? periodesDeColle({ debut: gardees.debutLe, fin: gardees.finLe }, retraitsDe(retraits)) : [];
      const comptees = publiees.length ? intervalles(publiees) : calculees;

      return {
        niveau,
        classeIds,
        debutLe: publiees[0]?.debutLe ?? gardees?.debutLe ?? null,
        finLe: publiees.at(-1)?.finLe ?? gardees?.finLe ?? null,
        periodes: publiees,
        calculees,
        // Le compte des semaines ne dépend pas du nombre de colonnes.
        semaines: semainesDeColle(comptees, intervalles(retraits), 1).length
      };
    })
  );
}

/** **Garde les bornes d'un niveau.** Rien ne s'écrit dans l'Agenda. */
export async function garderLesBornes(base: Base, annee: string, niveau: string, bornes: Intervalle, par: string) {
  await base
    .insert(colloscopesBornes)
    .values({ annee, niveau, debutLe: bornes.debut, finLe: bornes.fin, modifieLe: new Date(), modifiePar: par })
    .onConflictDoUpdate({
      target: [colloscopesBornes.annee, colloscopesBornes.niveau],
      set: { debutLe: bornes.debut, finLe: bornes.fin, modifieLe: new Date(), modifiePar: par }
    });
}

export type Publication =
  | { ok: true; periodes: number }
  | { ok: false; error: 'bornes_absentes' | 'niveau_inconnu' | 'aucune_semaine' }
  | { ok: false; error: 'periodes_retouchees'; enPlace: number };

const memes = (a: Intervalle[], b: Intervalle[]) =>
  a.length === b.length && a.every((x, i) => x.debut === b[i].debut && x.fin === b[i].fin);

/**
 * **Publier les périodes d'un niveau** : celles que ses bornes donnent
 * remplacent celles en place, pour toutes ses classes. Si celles en place ne
 * sont pas celles que le calcul donne — retouchées dans l'Agenda, ou bornes
 * changées —, le remplacement attend `confirmer`.
 */
export async function publierLesPeriodes(
  base: Base,
  annee: string,
  niveau: string,
  confirmer: boolean
): Promise<Publication> {
  const [bornes] = await base
    .select()
    .from(colloscopesBornes)
    .where(and(eq(colloscopesBornes.annee, annee), eq(colloscopesBornes.niveau, niveau)));
  if (!bornes) return { ok: false, error: 'bornes_absentes' };

  const classeIds = await classesDuNiveau(base, annee, niveau);
  if (!classeIds.length) return { ok: false, error: 'niveau_inconnu' };

  const [enPlace, retraits] = await Promise.all([
    periodesDesClasses(base, annee, classeIds, [NATURE_DE_LA_FENETRE]),
    periodesDesClasses(base, annee, classeIds, NATURES_SANS_COLLE)
  ]);
  const blocs = periodesDeColle({ debut: bornes.debutLe, fin: bornes.finLe }, retraitsDe(retraits));
  if (!blocs.length) return { ok: false, error: 'aucune_semaine' };
  if (enPlace.length && !memes(intervalles(enPlace), blocs) && !confirmer) {
    return { ok: false, error: 'periodes_retouchees', enPlace: enPlace.length };
  }

  await base.transaction(async (tx) => {
    // `periodes_classes` suit en cascade.
    if (enPlace.length) await tx.delete(periodes).where(inArray(periodes.id, enPlace.map((p) => p.id)));
    for (const [i, b] of blocs.entries()) {
      const id = crypto.randomUUID();
      await tx.insert(periodes).values({
        id,
        annee,
        libelle: `Colles — ${niveau} (${i + 1}/${blocs.length})`,
        type: NATURE_DE_LA_FENETRE,
        debutLe: b.debut,
        finLe: b.fin,
        heureDebut: '08:00',
        heureFin: '20:00'
      });
      await tx.insert(periodesClasses).values(classeIds.map((classeId) => ({ periodeId: id, classeId })));
    }
  });

  return { ok: true, periodes: blocs.length };
}
