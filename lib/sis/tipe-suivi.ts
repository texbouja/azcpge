import { and, asc, count, eq, inArray, isNull } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import type { baseSis } from '@/db/client';
import { inscriptions, matieres, periodes, periodesClasses, personnes, tipeDemandes, tipePieces, tipeSujets } from '@/db/schema';
import { NATURE_DU_TIPE } from '@/lib/sis/natures';
import { classesDuTipe, encadrantsParDefaut, type Deplacement } from '@/lib/sis/tipe-en-base';

type Base = ReturnType<typeof baseSis>;

/**
 * **Le suivi des élèves** (chantier 0.90, lots 6 et 7) — les cartes des
 * élèves. Elles ne disent rien qu'*Encadrement* et l'Agenda ne disent : le
 * titre, la matière, l'encadrant, les échéances de la classe, une demande
 * qui attend, les pièces.
 */

export interface CarteTipe {
  eleveId: string;
  prenom: string;
  nom: string;
  classeId: string;
  titre: string | null;
  matiereId: string | null;
  encadrantId: string | null;
  encadrant: string | null;
  demande: { id: string; matiereId: string; demandeeLe: string } | null;
  pieces: number;
}

export interface EcheanceTipe {
  id: string;
  libelle: string;
  sorte: string | null;
  debutLe: string;
  finLe: string;
  heureDebut: string;
  heureFin: string;
  /** Ce que l'élève y fait, en Markdown. */
  description: string | null;
  classeIds: string[];
}

export interface Suivi {
  annee: string;
  classes: Array<{ id: string; nom: string }>;
  matieres: Array<{ id: string; nom: string }>;
  cartes: CarteTipe[];
  echeances: EcheanceTipe[];
}

/** Qui regarde : la direction et la scolarité tout, l'encadrant les siens, l'élève la sienne. */
export type Regard = { tout: true } | { encadrant: string } | { eleve: string };

export async function lireLeSuivi(base: Base, annee: string, regard: Regard): Promise<Suivi> {
  // La démonstration n'entre que pour qui la regarde de l'intérieur : un encadrant, un élève.
  const lesClasses = await classesDuTipe(base, annee, !('tout' in regard));
  const classeIds = lesClasses.map((c) => c.id);
  const lesMatieres = await base.select({ id: matieres.id, nom: matieres.nom }).from(matieres).where(eq(matieres.tipe, true)).orderBy(asc(matieres.rang));
  if (!classeIds.length) return { annee, classes: [], matieres: lesMatieres, cartes: [], echeances: [] };

  const encadrant = alias(personnes, 'encadrant');
  const lignes = await base
    .select({
      eleveId: personnes.id,
      prenom: personnes.prenom,
      nom: personnes.nom,
      classeId: inscriptions.classeId,
      titre: tipeSujets.titre,
      matiereId: tipeSujets.matiereId,
      encadrantId: tipeSujets.encadrantId,
      encadrantNom: encadrant.nom,
      encadrantPrenom: encadrant.prenom
    })
    .from(inscriptions)
    .innerJoin(personnes, eq(personnes.id, inscriptions.personneId))
    .leftJoin(tipeSujets, and(eq(tipeSujets.eleveId, inscriptions.personneId), eq(tipeSujets.annee, inscriptions.annee)))
    .leftJoin(encadrant, eq(encadrant.id, tipeSujets.encadrantId))
    .where(
      and(
        eq(inscriptions.annee, annee),
        inArray(inscriptions.classeId, classeIds),
        'eleve' in regard ? eq(inscriptions.personneId, regard.eleve) : undefined,
        'encadrant' in regard ? eq(tipeSujets.encadrantId, regard.encadrant) : undefined
      )
    )
    .orderBy(asc(personnes.nom), asc(personnes.prenom));

  const ids = lignes.map((l) => l.eleveId);
  const demandes = ids.length
    ? await base
        .select({ id: tipeDemandes.id, eleveId: tipeDemandes.eleveId, matiereId: tipeDemandes.matiereId, demandeeLe: tipeDemandes.demandeeLe })
        .from(tipeDemandes)
        .where(and(eq(tipeDemandes.annee, annee), isNull(tipeDemandes.issue), inArray(tipeDemandes.eleveId, ids)))
    : [];
  const pieces = ids.length
    ? await base
        .select({ eleveId: tipePieces.eleveId, n: count() })
        .from(tipePieces)
        .where(and(eq(tipePieces.annee, annee), inArray(tipePieces.eleveId, ids)))
        .groupBy(tipePieces.eleveId)
    : [];

  const siennes = [...new Set(lignes.map((l) => l.classeId))];
  const echeances = siennes.length ? await echeancesDesClasses(base, annee, siennes) : [];

  return {
    annee,
    classes: lesClasses.filter((c) => siennes.includes(c.id)),
    matieres: lesMatieres,
    cartes: lignes.map((l) => {
      const d = demandes.find((x) => x.eleveId === l.eleveId);
      return {
        eleveId: l.eleveId,
        prenom: l.prenom,
        nom: l.nom,
        classeId: l.classeId,
        titre: l.titre ?? null,
        matiereId: l.matiereId ?? null,
        encadrantId: l.encadrantId ?? null,
        encadrant: l.encadrantNom ? `${l.encadrantNom} ${l.encadrantPrenom ?? ''}`.trim() : null,
        demande: d ? { id: d.id, matiereId: d.matiereId, demandeeLe: d.demandeeLe.toISOString() } : null,
        pieces: pieces.find((p) => p.eleveId === l.eleveId)?.n ?? 0
      };
    }),
    echeances
  };
}

/** Les échéances TIPE de ces classes, dans l'ordre où elles tombent. */
export async function echeancesDesClasses(base: Base, annee: string, classeIds: string[]): Promise<EcheanceTipe[]> {
  const l = await base
    .select({
      id: periodes.id,
      libelle: periodes.libelle,
      sorte: periodes.sorte,
      debutLe: periodes.debutLe,
      finLe: periodes.finLe,
      heureDebut: periodes.heureDebut,
      heureFin: periodes.heureFin,
      description: periodes.description,
      classeId: periodesClasses.classeId
    })
    .from(periodes)
    .innerJoin(periodesClasses, eq(periodesClasses.periodeId, periodes.id))
    .where(and(eq(periodes.annee, annee), eq(periodes.type, NATURE_DU_TIPE), inArray(periodesClasses.classeId, classeIds)))
    .orderBy(asc(periodes.finLe), asc(periodes.heureFin));
  const parId = new Map<string, EcheanceTipe>();
  for (const e of l) {
    const deja = parId.get(e.id);
    if (deja) deja.classeIds.push(e.classeId);
    else parId.set(e.id, { id: e.id, libelle: e.libelle, sorte: e.sorte, debutLe: e.debutLe, finLe: e.finLe, heureDebut: e.heureDebut, heureFin: e.heureFin, description: e.description, classeIds: [e.classeId] });
  }
  return [...parId.values()];
}

/** L'élève est-il cette année dans une classe du TIPE ? */
export async function estEleveDuTipe(base: Base, annee: string, eleveId: string): Promise<boolean> {
  const classeIds = (await classesDuTipe(base, annee, true)).map((c) => c.id);
  if (!classeIds.length) return false;
  const [i] = await base
    .select({ id: inscriptions.id })
    .from(inscriptions)
    .where(and(eq(inscriptions.annee, annee), eq(inscriptions.personneId, eleveId), inArray(inscriptions.classeId, classeIds)))
    .limit(1);
  return !!i;
}

export const TITRE_MAX = 200;

/** **Le titre**, que l'élève écrit lui-même. Vide, il s'efface. */
export async function ecrireLeTitre(base: Base, annee: string, eleveId: string, titre: string): Promise<void> {
  const propre = titre.trim().slice(0, TITRE_MAX) || null;
  const maintenant = new Date();
  await base
    .insert(tipeSujets)
    .values({ annee, eleveId, titre: propre, titreLe: maintenant })
    .onConflictDoUpdate({ target: [tipeSujets.annee, tipeSujets.eleveId], set: { titre: propre, titreLe: maintenant } });
}

export type DemandeRefusee = 'matiere_hors_tipe' | 'meme_matiere' | 'demande_ouverte' | 'demande_inconnue' | 'encadrant_absent';

/** **Demander un changement de matière** — une seule ouverte à la fois. */
export async function demander(base: Base, annee: string, eleveId: string, matiereId: string): Promise<{ ok: true; id: string } | { ok: false; error: DemandeRefusee }> {
  const [m] = await base.select({ tipe: matieres.tipe }).from(matieres).where(eq(matieres.id, matiereId)).limit(1);
  if (!m?.tipe) return { ok: false, error: 'matiere_hors_tipe' };
  const [s] = await base
    .select({ matiereId: tipeSujets.matiereId })
    .from(tipeSujets)
    .where(and(eq(tipeSujets.annee, annee), eq(tipeSujets.eleveId, eleveId)))
    .limit(1);
  if (s?.matiereId === matiereId) return { ok: false, error: 'meme_matiere' };
  const id = crypto.randomUUID();
  const fait = await base.insert(tipeDemandes).values({ id, annee, eleveId, matiereId }).onConflictDoNothing().returning({ id: tipeDemandes.id });
  if (!fait.length) return { ok: false, error: 'demande_ouverte' };
  return { ok: true, id };
}

/** L'élève retire sa demande, tant qu'elle attend. */
export async function retirerLaDemande(base: Base, annee: string, eleveId: string): Promise<boolean> {
  const l = await base
    .delete(tipeDemandes)
    .where(and(eq(tipeDemandes.annee, annee), eq(tipeDemandes.eleveId, eleveId), isNull(tipeDemandes.issue)))
    .returning({ id: tipeDemandes.id });
  return l.length > 0;
}

/**
 * **Trancher une demande.** Refusée, elle se ferme. Acceptée, l'élève passe
 * à l'encadrant par défaut de sa classe dans la matière demandée ; sans
 * encadrant par défaut, la direction le coche dans *Encadrement*.
 */
export async function trancher(
  base: Base,
  annee: string,
  par: string,
  demandeId: string,
  issue: 'acceptee' | 'refusee'
): Promise<{ ok: true; eleveId: string; deplacements: Deplacement[] } | { ok: false; error: DemandeRefusee }> {
  return base.transaction(async (tx) => {
    const [d] = await tx
      .select({ eleveId: tipeDemandes.eleveId, matiereId: tipeDemandes.matiereId })
      .from(tipeDemandes)
      .where(and(eq(tipeDemandes.id, demandeId), eq(tipeDemandes.annee, annee), isNull(tipeDemandes.issue)))
      .limit(1);
    if (!d) return { ok: false as const, error: 'demande_inconnue' as const };
    const maintenant = new Date();
    const deplacements: Deplacement[] = [];
    if (issue === 'acceptee') {
      const [i] = await tx
        .select({ classeId: inscriptions.classeId })
        .from(inscriptions)
        .where(and(eq(inscriptions.annee, annee), eq(inscriptions.personneId, d.eleveId)))
        .limit(1);
      const suivant = i ? (await encadrantsParDefaut(tx as unknown as Base, annee, [i.classeId])).find((e) => e.matiereId === d.matiereId)?.personneId : undefined;
      if (!suivant) return { ok: false as const, error: 'encadrant_absent' as const };
      const [avant] = await tx
        .select({ encadrantId: tipeSujets.encadrantId })
        .from(tipeSujets)
        .where(and(eq(tipeSujets.annee, annee), eq(tipeSujets.eleveId, d.eleveId)))
        .limit(1);
      await tx
        .insert(tipeSujets)
        .values({ annee, eleveId: d.eleveId, encadrantId: suivant, matiereId: d.matiereId, encadrePar: par, encadreLe: maintenant })
        .onConflictDoUpdate({
          target: [tipeSujets.annee, tipeSujets.eleveId],
          set: { encadrantId: suivant, matiereId: d.matiereId, encadrePar: par, encadreLe: maintenant }
        });
      deplacements.push({ eleveId: d.eleveId, avant: avant?.encadrantId ?? null, apres: suivant });
    }
    await tx.update(tipeDemandes).set({ issue, trancheePar: par, trancheeLe: maintenant }).where(eq(tipeDemandes.id, demandeId));
    return { ok: true as const, eleveId: d.eleveId, deplacements };
  });
}

/** **La section TIPE d'une fiche** (0.90, lot 8) : titre, matière, encadrant, prochaine échéance — jamais les pièces. */
export interface SectionTipe {
  titre: string | null;
  matiere: string | null;
  encadrant: string | null;
  prochaine: { libelle: string; finLe: string; heureFin: string; sorte: string | null } | null;
}

/**
 * Les sections TIPE de ces élèves d'une classe, à cette heure murale du
 * centre (`AAAA-MM-JJ HH:MM`). Rien pour une classe hors du TIPE.
 */
export async function sectionsTipe(base: Base, annee: string, classeId: string, eleveIds: string[], maintenant: string): Promise<Map<string, SectionTipe>> {
  if (!eleveIds.length || !(await classesDuTipe(base, annee, true)).some((c) => c.id === classeId)) return new Map();
  const encadrant = alias(personnes, 'encadrant');
  const sujets = await base
    .select({
      eleveId: tipeSujets.eleveId,
      titre: tipeSujets.titre,
      matiere: matieres.nom,
      encadrantNom: encadrant.nom,
      encadrantPrenom: encadrant.prenom
    })
    .from(tipeSujets)
    .leftJoin(matieres, eq(matieres.id, tipeSujets.matiereId))
    .leftJoin(encadrant, eq(encadrant.id, tipeSujets.encadrantId))
    .where(and(eq(tipeSujets.annee, annee), inArray(tipeSujets.eleveId, eleveIds)));
  const prochaine = (await echeancesDesClasses(base, annee, [classeId])).find((e) => `${e.finLe} ${e.heureFin.slice(0, 5)}` >= maintenant) ?? null;
  return new Map(
    eleveIds.map((id) => {
      const s = sujets.find((x) => x.eleveId === id);
      return [
        id,
        {
          titre: s?.titre ?? null,
          matiere: s?.matiere ?? null,
          encadrant: s?.encadrantNom ? `${s.encadrantNom} ${s.encadrantPrenom ?? ''}`.trim() : null,
          prochaine: prochaine ? { libelle: prochaine.libelle, finLe: prochaine.finLe, heureFin: prochaine.heureFin, sorte: prochaine.sorte } : null
        }
      ];
    })
  );
}
