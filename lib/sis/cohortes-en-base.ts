/**
 * **Les cohortes, en base** (chantier 0.14, lot 1) : ce que l'écran lit, et
 * l'écriture d'une cohorte — sa série, ses classes, ses membres, ses
 * animateurs — en une transaction. La partition se vérifie ici pour le dire
 * par des noms, et se tient en base (`cohortes_membres_partition`).
 */
import { suivreLesGroupes } from '@/lib/sis/eleves-de-la-seance';
import { and, asc, eq, inArray, ne } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import {
  classes,
  cohortes,
  cohortesAnimateurs,
  cohortesClasses,
  cohortesMembres,
  cohortesNatures,
  cohortesSeries,
  inscriptions,
  lmsCategories,
  matieres,
  personnes
} from '@/db/schema';
import type { CohorteLue, ConnusDeLaCohorte } from '@/lib/sis/cohorte';
import { NATURE_DU_GROUPE_DE_RATTRAPAGE } from '@/lib/sis/natures';
import { user } from '@/db/schema/identite';

type Base = ReturnType<typeof baseSis>;

/** `officielle` : la direction, dans *Groupes* ; `professeur` : le LMS (0.20.1). */
export type Origine = 'officielle' | 'professeur';

/** Une violation d'unicité : la partition a parlé avant la vérification par les noms. */
export const estUnDoublon = (e: unknown) => (e as { code?: string })?.code === '23505';

export interface ContexteDesCohortes {
  /** `nom` : celui d'une nature d'activité (0.20.3), tenu par sa catégorie ; les officielles se traduisent. */
  natures: Array<{ id: string; evaluee: boolean; droitMembres: string; droitAnimateurs: string; nom?: string }>;
  series: Array<{ id: string; nature: string; libelle: string }>;
  classes: Array<{ id: string; nom: string }>;
  eleves: Array<{ id: string; nom: string; classeIds: string[] }>;
  enseignants: Array<{ id: string; nom: string }>;
  matieres: Array<{ id: string; nom: string }>;
}

/**
 * Ce que la modale propose, et ce que la lecture vérifie. Les natures sont
 * celles de l'origine ; les séries, celles de ces natures — et pour un
 * professeur, les siennes seulement (`seriesDe`).
 */
export async function contexteDesCohortes(
  base: Base,
  annee: string,
  origine: Origine = 'officielle',
  seriesDe?: string
): Promise<ContexteDesCohortes> {
  // Les natures d'activité (0.20.3) sont celles qui ont leur catégorie : leur nom, leur ordre.
  const lesNatures =
    origine === 'officielle'
      ? base
          .select()
          .from(cohortesNatures)
          .where(and(eq(cohortesNatures.officielle, true), ne(cohortesNatures.id, NATURE_DU_GROUPE_DE_RATTRAPAGE)))
          .orderBy(asc(cohortesNatures.id))
      : base
          .select({
            id: cohortesNatures.id,
            evaluee: cohortesNatures.evaluee,
            droitMembres: cohortesNatures.droitMembres,
            droitAnimateurs: cohortesNatures.droitAnimateurs,
            nom: lmsCategories.nom
          })
          .from(cohortesNatures)
          .innerJoin(lmsCategories, eq(lmsCategories.nature, cohortesNatures.id))
          .where(eq(cohortesNatures.officielle, false))
          .orderBy(asc(lmsCategories.rang));
  const [natures, series, lesClasses, inscrits, enseignants, lesMatieres] = await Promise.all([
    lesNatures,
    base
      .select({ id: cohortesSeries.id, nature: cohortesSeries.nature, libelle: cohortesSeries.libelle })
      .from(cohortesSeries)
      .innerJoin(cohortesNatures, eq(cohortesNatures.id, cohortesSeries.nature))
      .where(
        and(
          eq(cohortesSeries.annee, annee),
          eq(cohortesNatures.officielle, origine === 'officielle'),
          // Le groupe d'un rattrapage se forme avec lui, et ne se gère pas ici.
          ne(cohortesSeries.nature, NATURE_DU_GROUPE_DE_RATTRAPAGE),
          seriesDe ? eq(cohortesSeries.creePar, seriesDe) : undefined
        )
      )
      .orderBy(asc(cohortesSeries.libelle)),
    base.select({ id: classes.id, nom: classes.nom }).from(classes).where(and(eq(classes.annee, annee))).orderBy(asc(classes.nom)),
    base
      .select({ id: personnes.id, nom: personnes.nom, prenom: personnes.prenom, classeId: inscriptions.classeId })
      .from(inscriptions)
      .innerJoin(personnes, eq(personnes.id, inscriptions.personneId))
      .where(eq(inscriptions.annee, annee))
      .orderBy(asc(personnes.nom), asc(personnes.prenom)),
    base
      .select({ id: personnes.id, nom: personnes.nom, prenom: personnes.prenom })
      .from(personnes)
      .where(eq(personnes.statut, 'enseignant'))
      .orderBy(asc(personnes.nom), asc(personnes.prenom)),
    base.select({ id: matieres.id, nom: matieres.nomCourt }).from(matieres).orderBy(asc(matieres.nomCourt))
  ]);

  const eleves = new Map<string, { id: string; nom: string; classeIds: string[] }>();
  for (const i of inscrits) {
    const e = eleves.get(i.id) ?? eleves.set(i.id, { id: i.id, nom: `${i.nom} ${i.prenom}`, classeIds: [] }).get(i.id)!;
    e.classeIds.push(i.classeId);
  }

  return {
    natures: natures.map((n) => ({ id: n.id, evaluee: n.evaluee, droitMembres: n.droitMembres, droitAnimateurs: n.droitAnimateurs, ...('nom' in n ? { nom: n.nom } : {}) })),
    series,
    classes: lesClasses,
    eleves: [...eleves.values()],
    enseignants: enseignants.map((p) => ({ id: p.id, nom: `${p.nom} ${p.prenom}` })),
    matieres: lesMatieres
  };
}

export function connusDe(ctx: ContexteDesCohortes, annee: { du: string; au: string }): ConnusDeLaCohorte {
  return {
    annee,
    natures: new Set(ctx.natures.map((n) => n.id)),
    series: new Map(ctx.series.map((s) => [s.id, s.nature])),
    classes: new Set(ctx.classes.map((c) => c.id)),
    classesDe: new Map(ctx.eleves.map((e) => [e.id, new Set(e.classeIds)])),
    enseignants: new Set(ctx.enseignants.map((p) => p.id)),
    matieres: new Set(ctx.matieres.map((m) => m.id))
  };
}

export interface CohorteDeLEcran {
  id: string;
  nature: string;
  serieId: string;
  serie: string;
  nom: string;
  debutLe: string;
  finLe: string;
  classeIds: string[];
  membres: string[];
  animateurs: string[];
  droitMembres: string;
  droitAnimateurs: string;
  matiereId: string | null;
  objectifs: string;
  /** Tenue par des séances en présentiel (0.20.10) : une nature de l'Agenda. */
  presentiel: boolean;
  creePar: string;
  /**
   * Formée par la direction (15 nov. 2026) — une concentration, un concours
   * blanc : seule la direction la corrige ; ses encadrants y publient.
   */
  parLaDirection: boolean;
}

/** Les rôles de la direction : une activité qu'ils forment ne se corrige que par eux. */
const DIRECTION = /(^|,)\s*(admin|superStaff|staff)\s*(,|$)/;

/**
 * Les cohortes de l'année, d'une origine. `seulement` restreint à celles
 * qu'une personne a créées ou anime.
 */
export async function cohortesDeLAnnee(
  base: Base,
  annee: string,
  origine: Origine = 'officielle',
  seulement?: { adresse: string; personneId: string | null }
): Promise<CohorteDeLEcran[]> {
  const tetes = await base
    .select({
      id: cohortes.id,
      nature: cohortesSeries.nature,
      serieId: cohortes.serieId,
      serie: cohortesSeries.libelle,
      nom: cohortes.nom,
      debutLe: cohortes.debutLe,
      finLe: cohortes.finLe,
      droitMembres: cohortes.droitMembres,
      droitAnimateurs: cohortes.droitAnimateurs,
      matiereId: cohortes.matiereId,
      objectifs: cohortes.objectifs,
      presentiel: cohortes.presentiel,
      creePar: cohortes.creePar
    })
    .from(cohortes)
    .innerJoin(cohortesSeries, eq(cohortesSeries.id, cohortes.serieId))
    .where(and(eq(cohortes.annee, annee), eq(cohortes.origine, origine), ne(cohortesSeries.nature, NATURE_DU_GROUPE_DE_RATTRAPAGE)))
    .orderBy(asc(cohortesSeries.libelle), asc(cohortes.nom));
  if (!tetes.length) return [];

  const ids = tetes.map((t) => t.id);
  const createurs = [...new Set(tetes.map((t) => t.creePar.toLowerCase()))];
  const [cl, me, an, roles] = await Promise.all([
    base.select().from(cohortesClasses).where(inArray(cohortesClasses.cohorteId, ids)),
    base.select().from(cohortesMembres).where(inArray(cohortesMembres.cohorteId, ids)),
    base.select().from(cohortesAnimateurs).where(inArray(cohortesAnimateurs.cohorteId, ids)),
    base.select({ email: user.email, role: user.role }).from(user).where(inArray(user.email, createurs))
  ]);
  const direction = new Set(roles.filter((r) => DIRECTION.test(r.role ?? '')).map((r) => r.email.toLowerCase()));

  const retenues = seulement
    ? tetes.filter(
        (t) =>
          t.creePar.toLowerCase() === seulement.adresse.toLowerCase() ||
          (!!seulement.personneId && an.some((x) => x.cohorteId === t.id && x.personneId === seulement.personneId))
      )
    : tetes;

  return retenues.map((t) => ({
    ...t,
    classeIds: cl.filter((x) => x.cohorteId === t.id).map((x) => x.classeId),
    membres: me.filter((x) => x.cohorteId === t.id).map((x) => x.personneId),
    animateurs: an.filter((x) => x.cohorteId === t.id).map((x) => x.personneId),
    parLaDirection: direction.has(t.creePar.toLowerCase())
  }));
}

export type Ecriture = { ok: true; id: string } | { ok: false; error: 'deja_dans_la_serie'; noms: string[] } | { ok: false; error: 'introuvable' };

/**
 * **Écrit une cohorte** — neuve (`id` nul) ou corrigée — avec sa série, ses
 * classes, ses membres, ses animateurs. Un élève déjà dans une autre cohorte
 * de la série se refuse **par son nom**.
 */
export async function ecrireLaCohorte(
  base: Base,
  id: string | null,
  c: CohorteLue,
  annee: string,
  par: string,
  origine: Origine = 'officielle'
): Promise<Ecriture> {
  if (id) {
    const [avant] = await base.select({ id: cohortes.id }).from(cohortes).where(and(eq(cohortes.id, id), eq(cohortes.origine, origine)));
    if (!avant) return { ok: false, error: 'introuvable' };
  }

  if (c.serieId && c.membres.length) {
    const pris = await base
      .select({ nom: personnes.nom, prenom: personnes.prenom })
      .from(cohortesMembres)
      .innerJoin(personnes, eq(personnes.id, cohortesMembres.personneId))
      .where(
        and(
          eq(cohortesMembres.serieId, c.serieId),
          inArray(cohortesMembres.personneId, c.membres),
          id ? ne(cohortesMembres.cohorteId, id) : undefined
        )
      );
    if (pris.length) return { ok: false, error: 'deja_dans_la_serie', noms: pris.map((p) => `${p.nom} ${p.prenom}`) };
  }

  const cohorteId = id ?? crypto.randomUUID();
  await base.transaction(async (tx) => {
    let serieId = c.serieId;
    if (!serieId) {
      serieId = crypto.randomUUID();
      await tx.insert(cohortesSeries).values({ id: serieId, annee, nature: c.nature, libelle: c.nouvelleSerie as string, creePar: par, creeLe: new Date() });
    }

    // Ce qui n'est pas envoyé ne change pas (0.14, lot 8 bis) : une cohorte
    // officielle n'a à l'écran ni encadrants, ni droits, ni matière, ni objectifs.
    const valeurs = {
      serieId,
      nom: c.nom,
      debutLe: c.debutLe,
      finLe: c.finLe,
      ...(c.droitMembres ? { droitMembres: c.droitMembres } : {}),
      ...(c.droitAnimateurs ? { droitAnimateurs: c.droitAnimateurs } : {}),
      ...(c.matiereId !== undefined ? { matiereId: c.matiereId } : {}),
      ...(c.objectifs !== undefined ? { objectifs: c.objectifs } : {}),
      ...(c.presentiel !== undefined ? { presentiel: c.presentiel } : {})
    };
    if (id) {
      // Les membres suivent la série par la clé composite (`ON UPDATE CASCADE`).
      await tx.update(cohortes).set(valeurs).where(eq(cohortes.id, id));
      await tx.delete(cohortesClasses).where(eq(cohortesClasses.cohorteId, id));
      await tx.delete(cohortesMembres).where(eq(cohortesMembres.cohorteId, id));
      if (c.animateurs) await tx.delete(cohortesAnimateurs).where(eq(cohortesAnimateurs.cohorteId, id));
    } else {
      // Neuve : les droits de sa nature, quand l'écran n'en dit rien.
      const [nature] = await tx.select().from(cohortesNatures).where(eq(cohortesNatures.id, c.nature));
      await tx.insert(cohortes).values({
        id: cohorteId,
        annee,
        origine,
        membresPar: 'liste',
        creePar: par,
        creeLe: new Date(),
        droitMembres: nature.droitMembres,
        droitAnimateurs: nature.droitAnimateurs,
        ...valeurs
      });
    }

    await tx.insert(cohortesClasses).values(c.classeIds.map((classeId) => ({ cohorteId, classeId })));
    if (c.membres.length) await tx.insert(cohortesMembres).values(c.membres.map((personneId) => ({ cohorteId, serieId: serieId as string, personneId })));
    if (c.animateurs?.length) await tx.insert(cohortesAnimateurs).values(c.animateurs.map((personneId) => ({ cohorteId, personneId })));
    // Ses colles à venir suivent ses membres ; celles qui ont eu lieu gardent les leurs (0.22.23).
    if (id) await suivreLesGroupes(tx, [id], new Date());
  });

  return { ok: true, id: cohorteId };
}

/** Retire une cohorte d'une origine ; ses classes, membres, animateurs suivent. */
export async function retirerLaCohorte(base: Base, id: string, origine: Origine = 'officielle'): Promise<boolean> {
  const r = await base
    .delete(cohortes)
    .where(and(eq(cohortes.id, id), eq(cohortes.origine, origine)))
    .returning({ id: cohortes.id });
  return r.length > 0;
}
