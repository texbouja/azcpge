import { and, asc, eq, inArray, isNotNull } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { FEUILLE_SANS_ENCADRANT, inscriptions, personnes, tipeFeuilles, tipeSujets } from '@/db/schema';
import { encadrantsParDefaut } from '@/lib/sis/tipe-en-base';

type Base = ReturnType<typeof baseSis>;

/**
 * **L'appel de la séance TIPE** (chantier 0.90, lot 5) — la séance n'a pas
 * de matière, tous les encadrants de la classe y sont : **chaque encadrant
 * fait l'appel de ses élèves**. Une feuille par encadrant qui en a dans la
 * classe, et une feuille *Sans encadrant*, que tout encadrant de la classe
 * peut tenir.
 */

export interface FeuilleTipe {
  /** L'id de l'encadrant, ou `sans`. */
  id: string;
  prenom: string | null;
  nom: string | null;
  eleves: string[];
}

/** **Les encadrants d'une classe** : ses encadrants par défaut, et ceux qui y encadrent un élève. */
export async function encadrantsDeLaClasse(base: Base, annee: string, classeId: string): Promise<string[]> {
  const defaut = (await encadrantsParDefaut(base, annee, [classeId])).map((d) => d.personneId);
  const siens = await base
    .selectDistinct({ id: tipeSujets.encadrantId })
    .from(tipeSujets)
    .innerJoin(inscriptions, and(eq(inscriptions.personneId, tipeSujets.eleveId), eq(inscriptions.annee, tipeSujets.annee)))
    .where(and(eq(tipeSujets.annee, annee), eq(inscriptions.classeId, classeId)));
  return [...new Set([...defaut, ...siens.map((s) => s.id).filter((x): x is string => !!x)])];
}

/** Les feuilles d'une séance TIPE : une par encadrant qui a des élèves dans la classe, et `sans`. */
export async function feuillesDeLaSeance(base: Base, annee: string, classeId: string): Promise<FeuilleTipe[]> {
  const eleves = await base
    .select({ id: inscriptions.personneId, encadrantId: tipeSujets.encadrantId })
    .from(inscriptions)
    .innerJoin(personnes, eq(personnes.id, inscriptions.personneId))
    .leftJoin(tipeSujets, and(eq(tipeSujets.eleveId, inscriptions.personneId), eq(tipeSujets.annee, inscriptions.annee)))
    .where(and(eq(inscriptions.classeId, classeId), eq(inscriptions.annee, annee)))
    .orderBy(asc(personnes.nom), asc(personnes.prenom));
  const parEncadrant = new Map<string, string[]>();
  for (const e of eleves) {
    const k = e.encadrantId ?? FEUILLE_SANS_ENCADRANT;
    parEncadrant.set(k, [...(parEncadrant.get(k) ?? []), e.id]);
  }
  const ids = [...parEncadrant.keys()].filter((k) => k !== FEUILLE_SANS_ENCADRANT);
  const noms = ids.length
    ? new Map((await base.select({ id: personnes.id, prenom: personnes.prenom, nom: personnes.nom }).from(personnes).where(inArray(personnes.id, ids))).map((p) => [p.id, p]))
    : new Map<string, { prenom: string; nom: string }>();
  const feuilles: FeuilleTipe[] = ids
    .map((id) => ({ id, prenom: noms.get(id)?.prenom ?? null, nom: noms.get(id)?.nom ?? null, eleves: parEncadrant.get(id) ?? [] }))
    .sort((a, b) => (a.nom ?? '').localeCompare(b.nom ?? '', 'fr'));
  const sans = parEncadrant.get(FEUILLE_SANS_ENCADRANT);
  if (sans?.length) feuilles.push({ id: FEUILLE_SANS_ENCADRANT, prenom: null, nom: null, eleves: sans });
  return feuilles;
}

/**
 * **Les feuilles qu'une personne tient** : la sienne et *Sans encadrant*
 * pour un encadrant de la classe ; toutes pour qui tient le temps du centre.
 */
export function feuillesTenues(feuilles: FeuilleTipe[], moi: string | null, encadrants: string[], tientTout: boolean): FeuilleTipe[] {
  if (tientTout) return feuilles;
  if (!moi || !encadrants.includes(moi)) return [];
  return feuilles.filter((f) => f.id === moi || f.id === FEUILLE_SANS_ENCADRANT);
}

/** Les feuilles déjà validées de ces séances. */
export async function feuillesValidees(base: Base, seanceIds: string[]): Promise<Set<string>> {
  if (!seanceIds.length) return new Set();
  const l = await base
    .select({ seanceId: tipeFeuilles.seanceId, feuille: tipeFeuilles.feuille })
    .from(tipeFeuilles)
    .where(and(inArray(tipeFeuilles.seanceId, seanceIds), isNotNull(tipeFeuilles.appelLe)));
  return new Set(l.map((f) => `${f.seanceId}|${f.feuille}`));
}

/** Une feuille non validée de la séance reste-t-elle ? Sinon, l'appel de la séance est fait. */
export function toutesValidees(feuilles: FeuilleTipe[], validees: Set<string>, seanceId: string): boolean {
  return feuilles.every((f) => validees.has(`${seanceId}|${f.id}`));
}

