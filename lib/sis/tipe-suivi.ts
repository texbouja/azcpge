import { and, asc, count, eq, inArray, isNull, or } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import type { baseSis } from '@/db/client';
import { fils, filsMessages, inscriptions, matieres, periodes, periodesClasses, personnes, tipeDemandes, tipePieces, tipeSujets } from '@/db/schema';
import { NATURE_DU_TIPE } from '@/lib/sis/natures';
import { classesDuTipe, encadrantsDesNiveaux, type Deplacement } from '@/lib/sis/tipe-en-base';

type Base = ReturnType<typeof baseSis>;

/**
 * **Le suivi des élèves** (chantier 0.90, lots 6 et 7) — les cartes des
 * élèves. Elles ne disent rien qu'*Encadrement* et l'Agenda ne disent : le
 * titre, la matière, l'encadrant, les échéances de la classe, une demande
 * qui attend, les pièces.
 *
 * **L'élève choisit son encadrant** (0.90.2) parmi les professeurs des
 * matières `tipe` de son niveau ; choisir, c'est le lui demander, et le
 * professeur répond. Le choix ferme à la clôture de la première échéance du
 * concours de la classe ; sans elle, il reste ouvert.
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
  /** Le professeur demandé, quand une demande attend. */
  demande: { id: string; encadrantId: string | null; encadrant: string | null; matiereId: string; demandeeLe: string } | null;
  pieces: number;
  /** Les messages de son fil (0.90.3), masqués exclus ; 0 pour la direction, qui ne le lit pas. */
  messages: number;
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
  const lesClasses = await classesDuTipe(base, annee);
  const classeIds = lesClasses.map((c) => c.id);
  const lesMatieres = await base.select({ id: matieres.id, nom: matieres.nom }).from(matieres).where(eq(matieres.tipe, true)).orderBy(asc(matieres.rang));
  if (!classeIds.length) return { annee, classes: [], matieres: lesMatieres, cartes: [], echeances: [] };

  // L'encadrant voit aussi les élèves qui le demandent.
  const demandeurs =
    'encadrant' in regard
      ? (
          await base
            .select({ id: tipeDemandes.eleveId })
            .from(tipeDemandes)
            .where(and(eq(tipeDemandes.annee, annee), isNull(tipeDemandes.issue), eq(tipeDemandes.encadrantId, regard.encadrant)))
        ).map((d) => d.id)
      : [];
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
        'encadrant' in regard
          ? demandeurs.length
            ? or(eq(tipeSujets.encadrantId, regard.encadrant), inArray(inscriptions.personneId, demandeurs))
            : eq(tipeSujets.encadrantId, regard.encadrant)
          : undefined
      )
    )
    .orderBy(asc(personnes.nom), asc(personnes.prenom));

  const ids = lignes.map((l) => l.eleveId);
  const demande = alias(personnes, 'demande');
  const demandes = ids.length
    ? await base
        .select({
          id: tipeDemandes.id,
          eleveId: tipeDemandes.eleveId,
          encadrantId: tipeDemandes.encadrantId,
          encadrantNom: demande.nom,
          encadrantPrenom: demande.prenom,
          matiereId: tipeDemandes.matiereId,
          demandeeLe: tipeDemandes.demandeeLe
        })
        .from(tipeDemandes)
        .leftJoin(demande, eq(demande.id, tipeDemandes.encadrantId))
        .where(and(eq(tipeDemandes.annee, annee), isNull(tipeDemandes.issue), inArray(tipeDemandes.eleveId, ids)))
    : [];
  const pieces = ids.length
    ? await base
        .select({ eleveId: tipePieces.eleveId, n: count() })
        .from(tipePieces)
        .where(and(eq(tipePieces.annee, annee), inArray(tipePieces.eleveId, ids)))
        .groupBy(tipePieces.eleveId)
    : [];
  const messages = ids.length && !('tout' in regard)
    ? await base
        .select({ eleveId: fils.eleveId, n: count() })
        .from(filsMessages)
        .innerJoin(fils, eq(fils.id, filsMessages.filId))
        .where(and(eq(fils.nature, 'tipe'), eq(fils.objetId, annee), inArray(fils.eleveId, ids), isNull(filsMessages.masqueLe)))
        .groupBy(fils.eleveId)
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
        demande: d
          ? {
              id: d.id,
              encadrantId: d.encadrantId,
              encadrant: d.encadrantNom ? `${d.encadrantNom} ${d.encadrantPrenom ?? ''}`.trim() : null,
              matiereId: d.matiereId,
              demandeeLe: d.demandeeLe.toISOString()
            }
          : null,
        pieces: pieces.find((p) => p.eleveId === l.eleveId)?.n ?? 0,
        messages: messages.find((m) => m.eleveId === l.eleveId)?.n ?? 0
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
  const classeIds = (await classesDuTipe(base, annee)).map((c) => c.id);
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

export type DemandeRefusee = 'choix_ferme' | 'hors_de_la_liste' | 'meme_encadrant' | 'demande_inconnue';

/** Un professeur qu'on peut choisir, et le nombre d'élèves qu'il encadre déjà. */
export interface EncadrantAuChoix {
  personneId: string;
  prenom: string;
  nom: string;
  matiereId: string;
  eleves: number;
}

export interface ChoixDeLEleve {
  /** La fin du choix, en heure murale du centre (`AAAA-MM-JJ HH:MM`) ; vide : pas de fin. */
  jusquA: string | null;
  ouvert: boolean;
  encadrants: EncadrantAuChoix[];
}

/** La classe de l'élève, et son niveau, s'il est du TIPE cette année. */
async function classeDuTipe(base: Base, annee: string, eleveId: string): Promise<{ id: string; niveau: string } | null> {
  const lesClasses = await classesDuTipe(base, annee);
  if (!lesClasses.length) return null;
  const [i] = await base
    .select({ classeId: inscriptions.classeId })
    .from(inscriptions)
    .where(
      and(
        eq(inscriptions.annee, annee),
        eq(inscriptions.personneId, eleveId),
        inArray(
          inscriptions.classeId,
          lesClasses.map((c) => c.id)
        )
      )
    )
    .limit(1);
  const c = i ? lesClasses.find((x) => x.id === i.classeId) : undefined;
  return c ? { id: c.id, niveau: c.niveau } : null;
}

/** **La fin du choix** d'une classe : la clôture de sa première échéance du concours. */
export async function finDuChoix(base: Base, annee: string, classeId: string): Promise<string | null> {
  const e = (await echeancesDesClasses(base, annee, [classeId])).find((x) => x.sorte === 'concours');
  return e ? `${e.finLe} ${e.heureFin.slice(0, 5)}` : null;
}

/**
 * **Le choix de l'élève** : les professeurs de son niveau, et jusqu'à quand.
 * `maintenant` est l'heure murale du centre (`AAAA-MM-JJ HH:MM`).
 */
export async function choixDeLEleve(base: Base, annee: string, eleveId: string, maintenant: string): Promise<ChoixDeLEleve | null> {
  const classe = await classeDuTipe(base, annee, eleveId);
  if (!classe) return null;
  const jusquA = await finDuChoix(base, annee, classe.id);
  const liste = await encadrantsDesNiveaux(base, annee, [classe.niveau]);
  const encadres = liste.length
    ? await base
        .select({ encadrantId: tipeSujets.encadrantId, matiereId: tipeSujets.matiereId, n: count() })
        .from(tipeSujets)
        .where(
          and(
            eq(tipeSujets.annee, annee),
            inArray(
              tipeSujets.encadrantId,
              liste.map((e) => e.personneId)
            )
          )
        )
        .groupBy(tipeSujets.encadrantId, tipeSujets.matiereId)
    : [];
  return {
    jusquA,
    ouvert: !jusquA || maintenant < jusquA,
    encadrants: liste.map((e) => ({
      personneId: e.personneId,
      prenom: e.prenom,
      nom: e.nom,
      matiereId: e.matiereId,
      eleves: encadres.find((x) => x.encadrantId === e.personneId && x.matiereId === e.matiereId)?.n ?? 0
    }))
  };
}

/**
 * **Demander un encadrant** — un professeur de la liste, dans sa matière,
 * tant que le choix est ouvert. Une seule demande ouverte : la nouvelle
 * remplace celle qui attendait.
 */
export async function demander(
  base: Base,
  annee: string,
  eleveId: string,
  encadrant: { personneId: string; matiereId: string },
  maintenant: string
): Promise<{ ok: true; id: string } | { ok: false; error: DemandeRefusee }> {
  const choix = await choixDeLEleve(base, annee, eleveId, maintenant);
  if (!choix?.ouvert) return { ok: false, error: 'choix_ferme' };
  if (!choix.encadrants.some((e) => e.personneId === encadrant.personneId && e.matiereId === encadrant.matiereId)) return { ok: false, error: 'hors_de_la_liste' };
  const [s] = await base
    .select({ encadrantId: tipeSujets.encadrantId, matiereId: tipeSujets.matiereId })
    .from(tipeSujets)
    .where(and(eq(tipeSujets.annee, annee), eq(tipeSujets.eleveId, eleveId)))
    .limit(1);
  if (s?.encadrantId === encadrant.personneId && s.matiereId === encadrant.matiereId) return { ok: false, error: 'meme_encadrant' };
  const id = crypto.randomUUID();
  await base.transaction(async (tx) => {
    await tx.delete(tipeDemandes).where(and(eq(tipeDemandes.annee, annee), eq(tipeDemandes.eleveId, eleveId), isNull(tipeDemandes.issue)));
    await tx.insert(tipeDemandes).values({ id, annee, eleveId, encadrantId: encadrant.personneId, matiereId: encadrant.matiereId });
  });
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
 * **Trancher une demande** — le professeur demandé (`pour`), ou la
 * direction. Refusée, elle se ferme. Acceptée, l'élève passe sous le
 * professeur, dans sa matière.
 */
export async function trancher(
  base: Base,
  annee: string,
  par: string,
  demandeId: string,
  issue: 'acceptee' | 'refusee',
  pour?: string
): Promise<{ ok: true; eleveId: string; encadrantId: string; deplacements: Deplacement[] } | { ok: false; error: DemandeRefusee }> {
  return base.transaction(async (tx) => {
    const [d] = await tx
      .select({ eleveId: tipeDemandes.eleveId, encadrantId: tipeDemandes.encadrantId, matiereId: tipeDemandes.matiereId })
      .from(tipeDemandes)
      .where(and(eq(tipeDemandes.id, demandeId), eq(tipeDemandes.annee, annee), isNull(tipeDemandes.issue)))
      .limit(1);
    if (!d?.encadrantId || (pour && d.encadrantId !== pour)) return { ok: false as const, error: 'demande_inconnue' as const };
    const maintenant = new Date();
    const deplacements: Deplacement[] = [];
    if (issue === 'acceptee') {
      const [avant] = await tx
        .select({ encadrantId: tipeSujets.encadrantId })
        .from(tipeSujets)
        .where(and(eq(tipeSujets.annee, annee), eq(tipeSujets.eleveId, d.eleveId)))
        .limit(1);
      await tx
        .insert(tipeSujets)
        .values({ annee, eleveId: d.eleveId, encadrantId: d.encadrantId, matiereId: d.matiereId, encadrePar: par, encadreLe: maintenant })
        .onConflictDoUpdate({
          target: [tipeSujets.annee, tipeSujets.eleveId],
          set: { encadrantId: d.encadrantId, matiereId: d.matiereId, encadrePar: par, encadreLe: maintenant }
        });
      if (avant?.encadrantId !== d.encadrantId) deplacements.push({ eleveId: d.eleveId, avant: avant?.encadrantId ?? null, apres: d.encadrantId });
    }
    await tx.update(tipeDemandes).set({ issue, trancheePar: par, trancheeLe: maintenant }).where(eq(tipeDemandes.id, demandeId));
    return { ok: true as const, eleveId: d.eleveId, encadrantId: d.encadrantId, deplacements };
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
  if (!eleveIds.length || !(await classesDuTipe(base, annee)).some((c) => c.id === classeId)) return new Map();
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
