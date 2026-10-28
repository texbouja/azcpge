import { and, asc, eq, inArray, isNotNull, isNull } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import {
  affectations,
  classes,
  inscriptions,
  matieres,
  personnes,
  reglesSeance,
  tipeDemandes,
  tipeSujets
} from '@/db/schema';
import { NATURE_DU_TIPE } from '@/lib/sis/natures';

type Base = ReturnType<typeof baseSis>;
type Transaction = Parameters<Parameters<Base['transaction']>[0]>[0];

/**
 * **L'encadrement du TIPE** (chantier 0.90, lot 4 ; 0.90.2).
 *
 * Un encadrant **encadre, dans une matière, des élèves** : c'est cela qui
 * donne à l'élève sa matière et son encadrant. **Les encadrants d'un
 * niveau** sont ses professeurs des matières `tipe`, lus dans les
 * affectations — un changement de professeur vaut aussitôt. L'élève en
 * choisit un, qui accepte (`tipe-suivi.ts`) ; la direction déplace et
 * décoche. Un élève a un encadrant, un seul.
 *
 * **Les classes du TIPE** sont celles qui ont sa séance cette année, et
 * celles dont un élève est déjà encadré.
 */

export interface ClasseTipe {
  id: string;
  nom: string;
  niveau: string;
}

export interface EleveTipe {
  eleveId: string;
  prenom: string;
  nom: string;
  classeId: string;
  encadrantId: string | null;
  matiereId: string | null;
  titre: string | null;
  /** Le professeur demandé, quand une demande attend. */
  demande: { id: string; encadrantId: string | null; matiereId: string } | null;
}

export interface EncadrantTipe {
  personneId: string;
  prenom: string;
  nom: string;
  matiereId: string;
  /** Les niveaux où il enseigne la matière. */
  niveaux: string[];
}

export interface Encadrement {
  annee: string;
  classes: ClasseTipe[];
  matieres: Array<{ id: string; nom: string }>;
  encadrants: EncadrantTipe[];
  eleves: EleveTipe[];
}

/** Les matières qui encadrent le TIPE. */
export async function matieresDuTipe(base: Base | Transaction): Promise<Array<{ id: string; nom: string }>> {
  return base.select({ id: matieres.id, nom: matieres.nom }).from(matieres).where(eq(matieres.tipe, true)).orderBy(asc(matieres.rang), asc(matieres.nom));
}

/** Les classes qui ont la séance TIPE cette année, et celles dont un élève est encadré. */
export async function classesDuTipe(base: Base | Transaction, annee: string): Promise<ClasseTipe[]> {
  const parLaSeance = await base
    .selectDistinct({ id: classes.id, nom: classes.nom, niveau: classes.niveau })
    .from(reglesSeance)
    .innerJoin(classes, eq(classes.id, reglesSeance.classeId))
    .where(and(eq(reglesSeance.annee, annee), eq(reglesSeance.type, NATURE_DU_TIPE)));
  const parLesEleves = await base
    .selectDistinct({ id: classes.id, nom: classes.nom, niveau: classes.niveau })
    .from(tipeSujets)
    .innerJoin(inscriptions, and(eq(inscriptions.personneId, tipeSujets.eleveId), eq(inscriptions.annee, tipeSujets.annee)))
    .innerJoin(classes, eq(classes.id, inscriptions.classeId))
    .where(and(eq(tipeSujets.annee, annee), isNotNull(tipeSujets.encadrantId)));
  const toutes = new Map([...parLaSeance, ...parLesEleves].map((c) => [c.id, c]));
  return [...toutes.values()].sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
}

/** Les encadrants par défaut de ces classes : leurs professeurs des matières `tipe`. */
export async function encadrantsParDefaut(
  base: Base | Transaction,
  annee: string,
  classeIds: string[]
): Promise<Array<{ personneId: string; classeId: string; matiereId: string }>> {
  if (!classeIds.length) return [];
  const l = await base
    .select({ personneId: affectations.personneId, classeId: affectations.classeId, matiereId: matieres.id })
    .from(affectations)
    .innerJoin(matieres, eq(matieres.id, affectations.matiereId))
    .where(and(eq(affectations.annee, annee), eq(matieres.tipe, true), inArray(affectations.classeId, classeIds)));
  return l.map((a) => ({ ...a, matiereId: a.matiereId as string }));
}

/**
 * **Les encadrants de ces niveaux** : les professeurs des matières `tipe`
 * affectés cette année à une classe du TIPE de chacun. Un professeur
 * affecté dans deux niveaux est des deux.
 */
export async function encadrantsDesNiveaux(base: Base | Transaction, annee: string, niveaux?: string[]): Promise<EncadrantTipe[]> {
  const lesClasses = (await classesDuTipe(base, annee)).filter((c) => !niveaux || niveaux.includes(c.niveau));
  if (!lesClasses.length) return [];
  const niveauDe = new Map(lesClasses.map((c) => [c.id, c.niveau]));
  const l = await base
    .select({ personneId: affectations.personneId, classeId: affectations.classeId, matiereId: matieres.id, rang: matieres.rang, prenom: personnes.prenom, nom: personnes.nom })
    .from(affectations)
    .innerJoin(matieres, eq(matieres.id, affectations.matiereId))
    .innerJoin(personnes, eq(personnes.id, affectations.personneId))
    .where(and(eq(affectations.annee, annee), eq(matieres.tipe, true), inArray(affectations.classeId, [...niveauDe.keys()])));
  const parCle = new Map<string, EncadrantTipe & { rang: number }>();
  for (const a of l) {
    const k = `${a.personneId}|${a.matiereId}`;
    const e = parCle.get(k) ?? { personneId: a.personneId, prenom: a.prenom, nom: a.nom, matiereId: a.matiereId, niveaux: [], rang: a.rang ?? 99 };
    const niveau = niveauDe.get(a.classeId)!;
    if (!e.niveaux.includes(niveau)) e.niveaux.push(niveau);
    parCle.set(k, e);
  }
  return [...parCle.values()]
    .sort((a, b) => a.rang - b.rang || a.nom.localeCompare(b.nom, 'fr') || a.prenom.localeCompare(b.prenom, 'fr'))
    .map(({ rang: _rang, ...e }) => e);
}

/** **L'encadrement de l'année, en entier** — ce que l'écran *Encadrement* montre. */
export async function lireLEncadrement(base: Base, annee: string): Promise<Encadrement> {
  const lesClasses = await classesDuTipe(base, annee);
  const classeIds = lesClasses.map((c) => c.id);
  const lesMatieres = await matieresDuTipe(base);
  const duNiveau = await encadrantsDesNiveaux(base, annee);

  const eleves = classeIds.length
    ? await base
        .select({
          eleveId: personnes.id,
          prenom: personnes.prenom,
          nom: personnes.nom,
          classeId: inscriptions.classeId,
          encadrantId: tipeSujets.encadrantId,
          matiereId: tipeSujets.matiereId,
          titre: tipeSujets.titre
        })
        .from(inscriptions)
        .innerJoin(personnes, eq(personnes.id, inscriptions.personneId))
        .leftJoin(tipeSujets, and(eq(tipeSujets.eleveId, inscriptions.personneId), eq(tipeSujets.annee, inscriptions.annee)))
        .where(and(eq(inscriptions.annee, annee), inArray(inscriptions.classeId, classeIds)))
        .orderBy(asc(personnes.nom), asc(personnes.prenom))
    : [];

  const demandes = await base
    .select({ id: tipeDemandes.id, eleveId: tipeDemandes.eleveId, encadrantId: tipeDemandes.encadrantId, matiereId: tipeDemandes.matiereId })
    .from(tipeDemandes)
    .where(and(eq(tipeDemandes.annee, annee), isNull(tipeDemandes.issue)));
  const demandeDe = new Map(demandes.map((d) => [d.eleveId, { id: d.id, encadrantId: d.encadrantId, matiereId: d.matiereId }]));

  // Qui encadre sans plus être d'un niveau (une affectation changée) garde
  // sa carte tant qu'il a des élèves.
  const connus = new Set(duNiveau.map((e) => `${e.personneId}|${e.matiereId}`));
  const restes = new Map<string, { personneId: string; matiereId: string }>();
  for (const e of eleves) {
    if (e.encadrantId && e.matiereId && !connus.has(`${e.encadrantId}|${e.matiereId}`)) restes.set(`${e.encadrantId}|${e.matiereId}`, { personneId: e.encadrantId, matiereId: e.matiereId });
  }
  const ids = [...new Set([...restes.values()].map((r) => r.personneId))];
  const noms = ids.length
    ? new Map((await base.select({ id: personnes.id, prenom: personnes.prenom, nom: personnes.nom }).from(personnes).where(inArray(personnes.id, ids))).map((p) => [p.id, p]))
    : new Map<string, { prenom: string; nom: string }>();

  return {
    annee,
    classes: lesClasses,
    matieres: lesMatieres,
    encadrants: [...duNiveau, ...[...restes.values()].map((r) => ({ ...r, prenom: noms.get(r.personneId)?.prenom ?? '', nom: noms.get(r.personneId)?.nom ?? '', niveaux: [] }))],
    eleves: eleves.map((e) => ({ ...e, titre: e.titre ?? null, encadrantId: e.encadrantId ?? null, matiereId: e.matiereId ?? null, demande: demandeDe.get(e.eleveId) ?? null }))
  };
}

/** **Les niveaux où ce professeur encadre dans cette matière** ; aucun : il n'encadre pas. */
export async function niveauxDeLEncadrant(base: Base | Transaction, annee: string, personneId: string, matiereId: string): Promise<string[]> {
  return (await encadrantsDesNiveaux(base, annee)).find((e) => e.personneId === personneId && e.matiereId === matiereId)?.niveaux ?? [];
}

/** Un déplacement : l'encadrant d'avant et celui d'après. Le dossier de l'élève suit (lot 7). */
export interface Deplacement {
  eleveId: string;
  avant: string | null;
  apres: string | null;
}

export type GesteRefuse = 'encadrant_inconnu' | 'eleve_hors_tipe' | 'hors_du_niveau';

/** Les élèves inscrits cette année dans une classe du TIPE, parmi ceux-là, et leur niveau. */
async function elevesDuTipe(tx: Base | Transaction, annee: string, eleveIds: string[]): Promise<Map<string, string>> {
  if (!eleveIds.length) return new Map();
  const lesClasses = await classesDuTipe(tx, annee);
  if (!lesClasses.length) return new Map();
  const niveauDe = new Map(lesClasses.map((c) => [c.id, c.niveau]));
  const l = await tx
    .select({ id: inscriptions.personneId, classeId: inscriptions.classeId })
    .from(inscriptions)
    .where(and(eq(inscriptions.annee, annee), inArray(inscriptions.personneId, eleveIds), inArray(inscriptions.classeId, [...niveauDe.keys()])));
  return new Map(l.map((e) => [e.id, niveauDe.get(e.classeId)!]));
}

/**
 * **Cocher des élèves dans la carte d'un encadrant** : ils passent sous lui,
 * dans sa matière, s'il enseigne dans leur niveau. Cocher un élève encadré
 * ailleurs le déplace. Une demande faite à cet encadrant se tient alors pour
 * acceptée.
 */
export async function encadrer(
  base: Base,
  annee: string,
  par: string,
  encadrant: { personneId: string; matiereId: string },
  eleveIds: string[]
): Promise<{ ok: true; deplacements: Deplacement[] } | { ok: false; error: GesteRefuse }> {
  return base.transaction(async (tx) => {
    const niveaux = await niveauxDeLEncadrant(tx, annee, encadrant.personneId, encadrant.matiereId);
    if (!niveaux.length) return { ok: false as const, error: 'encadrant_inconnu' as const };
    const pris = await elevesDuTipe(tx, annee, eleveIds);
    if (eleveIds.some((id) => !pris.has(id))) return { ok: false as const, error: 'eleve_hors_tipe' as const };
    if (eleveIds.some((id) => !niveaux.includes(pris.get(id)!))) return { ok: false as const, error: 'hors_du_niveau' as const };

    const avant = new Map(
      (
        await tx
          .select({ eleveId: tipeSujets.eleveId, encadrantId: tipeSujets.encadrantId, matiereId: tipeSujets.matiereId })
          .from(tipeSujets)
          .where(and(eq(tipeSujets.annee, annee), inArray(tipeSujets.eleveId, eleveIds)))
      ).map((s) => [s.eleveId, s])
    );
    const maintenant = new Date();
    const deplacements: Deplacement[] = [];
    for (const eleveId of eleveIds) {
      const a = avant.get(eleveId);
      if (a?.encadrantId === encadrant.personneId && a.matiereId === encadrant.matiereId) continue;
      await tx
        .insert(tipeSujets)
        .values({ annee, eleveId, encadrantId: encadrant.personneId, matiereId: encadrant.matiereId, encadrePar: par, encadreLe: maintenant })
        .onConflictDoUpdate({
          target: [tipeSujets.annee, tipeSujets.eleveId],
          set: { encadrantId: encadrant.personneId, matiereId: encadrant.matiereId, encadrePar: par, encadreLe: maintenant }
        });
      deplacements.push({ eleveId, avant: a?.encadrantId ?? null, apres: encadrant.personneId });
    }
    // La demande faite à cet encadrant est satisfaite par le geste même.
    if (deplacements.length) {
      await tx
        .update(tipeDemandes)
        .set({ issue: 'acceptee', trancheePar: par, trancheeLe: maintenant })
        .where(
          and(
            eq(tipeDemandes.annee, annee),
            isNull(tipeDemandes.issue),
            eq(tipeDemandes.encadrantId, encadrant.personneId),
            inArray(
              tipeDemandes.eleveId,
              deplacements.map((d) => d.eleveId)
            )
          )
        );
    }
    return { ok: true as const, deplacements };
  });
}

/** **Décocher** : l'élève n'a plus d'encadrant, ni de matière. */
export async function decocher(base: Base, annee: string, par: string, eleveIds: string[]): Promise<Deplacement[]> {
  if (!eleveIds.length) return [];
  return base.transaction(async (tx) => {
    const avant = await tx
      .select({ eleveId: tipeSujets.eleveId, encadrantId: tipeSujets.encadrantId })
      .from(tipeSujets)
      .where(and(eq(tipeSujets.annee, annee), inArray(tipeSujets.eleveId, eleveIds), isNotNull(tipeSujets.encadrantId)));
    if (!avant.length) return [];
    await tx
      .update(tipeSujets)
      .set({ encadrantId: null, matiereId: null, encadrePar: par, encadreLe: new Date() })
      .where(
        and(
          eq(tipeSujets.annee, annee),
          inArray(
            tipeSujets.eleveId,
            avant.map((a) => a.eleveId)
          )
        )
      );
    return avant.map((a) => ({ eleveId: a.eleveId, avant: a.encadrantId, apres: null }));
  });
}

/**
 * **Le lien « encadre »** (0.90, lot 6) — un « sur qui » de plus, à côté de
 * la classe et de la cohorte : un encadrant ouvre la fiche des élèves qu'il
 * encadre, même hors de ses classes. Il se lit dans l'encadrement, il ne se
 * recopie nulle part. Rend, par classe, les élèves qu'il encadre.
 */
export async function elevesEncadresPar(base: Base, adresse: string, annee: string): Promise<Map<string, Set<string>>> {
  const l = await base
    .select({ classeId: inscriptions.classeId, eleveId: tipeSujets.eleveId })
    .from(tipeSujets)
    .innerJoin(personnes, eq(personnes.id, tipeSujets.encadrantId))
    .innerJoin(inscriptions, and(eq(inscriptions.personneId, tipeSujets.eleveId), eq(inscriptions.annee, tipeSujets.annee)))
    .where(and(eq(tipeSujets.annee, annee), eq(personnes.email, adresse.toLowerCase())));
  const parClasse = new Map<string, Set<string>>();
  for (const e of l) parClasse.set(e.classeId, new Set([...(parClasse.get(e.classeId) ?? []), e.eleveId]));
  return parClasse;
}
