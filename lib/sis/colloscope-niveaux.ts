/**
 * **Les bornes des colles d'un niveau** (chantier 0.22, lot 3.1 ; 0.03.3) —
 * le premier et le dernier jour. **Elles font foi** depuis 0.03.3 : les
 * semaines de colle s'en calculent, moins les périodes spéciales de
 * l'Agenda ; rien ne se publie plus dans l'Agenda. Les périodes de nature
 * `colloscope` qu'il porte encore ne servent qu'aux niveaux sans bornes.
 */
import { and, asc, eq, inArray } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { classes, colloscopes, colloscopesBornes, periodes, periodesClasses } from '@/db/schema';
import { periodesDeColle, semainesDeColle, type Intervalle, retraitsDeColle } from '@/lib/sis/colles-dates';
import { comportementsEnBase } from '@/lib/sis/natures-en-base';

type Base = ReturnType<typeof baseSis>;
type Tx = Parameters<Parameters<Base['transaction']>[0]>[0];

export const NATURE_DE_LA_FENETRE = 'colloscope';

export interface NiveauDuColloscope {
  niveau: string;
  classeIds: string[];
  /** Les bornes gardées ; sans elles, celles des périodes publiées. */
  debutLe: string | null;
  finLe: string | null;
  /** Les bornes sont posées : elles font foi (0.03.3). */
  bornes: boolean;
  /** Les périodes publiées dans l'Agenda : elles font foi. */
  periodes: Array<{ id: string; debutLe: string; finLe: string }>;
  /** Ce que les bornes gardées donnent. */
  calculees: Intervalle[];
  /** Les semaines de colle des périodes publiées, ou à défaut calculées. */
  semaines: number;
}

async function classesDuNiveau(base: Base | Tx, annee: string, niveau: string): Promise<string[]> {
  const l = await base
    .select({ id: classes.id })
    .from(classes)
    .where(and(eq(classes.annee, annee), eq(classes.niveau, niveau)))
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
  // Ce que les colles sautent : les natures qui interrompent (0.03.10).
  const sansColle = [...(await comportementsEnBase(base)).interrompent];

  return Promise.all(
    niveaux.map(async ({ niveau }) => {
      const classeIds = await classesDuNiveau(base, annee, niveau);
      const [publiees, retraits] = await Promise.all([
        periodesDesClasses(base, annee, classeIds, [NATURE_DE_LA_FENETRE]),
        periodesDesClasses(base, annee, classeIds, sansColle)
      ]);
      const gardees = bornes.find((b) => b.niveau === niveau);
      const calculees = gardees ? periodesDeColle({ debut: gardees.debutLe, fin: gardees.finLe }, retraitsDe(retraits)) : [];
      const comptees = gardees ? calculees : intervalles(publiees);

      return {
        niveau,
        classeIds,
        debutLe: gardees?.debutLe ?? publiees[0]?.debutLe ?? null,
        finLe: gardees?.finLe ?? publiees.at(-1)?.finLe ?? null,
        bornes: !!gardees,
        periodes: publiees,
        calculees,
        // Le compte des semaines ne dépend pas du nombre de colonnes.
        semaines: semainesDeColle(comptees, intervalles(retraits), 1).length
      };
    })
  );
}

/** Les classes d'un niveau, cette année. */
export const classesDeNiveau = (base: Base | Tx, annee: string, niveau: string) => classesDuNiveau(base, annee, niveau);

/** **Garde les bornes d'un niveau.** Rien ne s'écrit dans l'Agenda. */
export async function garderLesBornes(base: Base | Tx, annee: string, niveau: string, bornes: Intervalle, par: string) {
  await base
    .insert(colloscopesBornes)
    .values({ annee, niveau, debutLe: bornes.debut, finLe: bornes.fin, modifieLe: new Date(), modifiePar: par })
    .onConflictDoUpdate({
      target: [colloscopesBornes.annee, colloscopesBornes.niveau],
      set: { debutLe: bornes.debut, finLe: bornes.fin, modifieLe: new Date(), modifiePar: par }
    });
}
