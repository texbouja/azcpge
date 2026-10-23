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
  tipeEncadrants,
  tipeSujets
} from '@/db/schema';
import { NATURE_DU_TIPE } from '@/lib/sis/natures';

type Base = ReturnType<typeof baseSis>;
type Transaction = Parameters<Parameters<Base['transaction']>[0]>[0];

/**
 * **L'encadrement du TIPE** (chantier 0.90, lot 4).
 *
 * Un encadrant **encadre, dans une matière, des élèves choisis un à un** :
 * c'est cela qui donne à l'élève sa matière et son encadrant. Les encadrants
 * **par défaut** d'une classe sont ses professeurs des matières `tipe`, lus
 * dans les affectations — un changement de professeur vaut aussitôt. La
 * direction en **ajoute** d'autres. Un élève a un encadrant, un seul.
 *
 * **Les classes du TIPE** sont celles qui ont sa séance cette année, et
 * celles dont un élève est déjà encadré.
 */

export interface ClasseTipe {
  id: string;
  nom: string;
}

export interface EleveTipe {
  eleveId: string;
  prenom: string;
  nom: string;
  classeId: string;
  encadrantId: string | null;
  matiereId: string | null;
  titre: string | null;
  /** La matière demandée, quand une demande attend. */
  demande: { id: string; matiereId: string } | null;
}

export interface EncadrantTipe {
  personneId: string;
  prenom: string;
  nom: string;
  matiereId: string;
  /** Les classes où il l'est d'office. */
  parDefaut: string[];
  /** Ajouté par la direction. */
  ajoute: boolean;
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

/**
 * Les classes qui ont la séance TIPE cette année, et celles dont un élève est
 * encadré. La classe de démonstration (0.16) n'est d'aucun écran réel : elle
 * n'entre qu'à la demande, pour qui la regarde de l'intérieur.
 */
export async function classesDuTipe(base: Base | Transaction, annee: string, avecDemonstration = false): Promise<ClasseTipe[]> {
  const reelle = avecDemonstration ? undefined : eq(classes.demonstration, false);
  const parLaSeance = await base
    .selectDistinct({ id: classes.id, nom: classes.nom })
    .from(reglesSeance)
    .innerJoin(classes, eq(classes.id, reglesSeance.classeId))
    .where(and(eq(reglesSeance.annee, annee), eq(reglesSeance.type, NATURE_DU_TIPE), reelle));
  const parLesEleves = await base
    .selectDistinct({ id: classes.id, nom: classes.nom })
    .from(tipeSujets)
    .innerJoin(inscriptions, and(eq(inscriptions.personneId, tipeSujets.eleveId), eq(inscriptions.annee, tipeSujets.annee)))
    .innerJoin(classes, eq(classes.id, inscriptions.classeId))
    .where(and(eq(tipeSujets.annee, annee), isNotNull(tipeSujets.encadrantId), reelle));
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

/** **L'encadrement de l'année, en entier** — ce que l'écran *Encadrement* montre. */
export async function lireLEncadrement(base: Base, annee: string): Promise<Encadrement> {
  const lesClasses = await classesDuTipe(base, annee);
  const classeIds = lesClasses.map((c) => c.id);
  const lesMatieres = await matieresDuTipe(base);

  const defaut = await encadrantsParDefaut(base, annee, classeIds);
  const ajoutes = await base
    .select({ personneId: tipeEncadrants.personneId, matiereId: tipeEncadrants.matiereId })
    .from(tipeEncadrants)
    .where(eq(tipeEncadrants.annee, annee));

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
    .select({ id: tipeDemandes.id, eleveId: tipeDemandes.eleveId, matiereId: tipeDemandes.matiereId })
    .from(tipeDemandes)
    .where(and(eq(tipeDemandes.annee, annee), isNull(tipeDemandes.issue)));
  const demandeDe = new Map(demandes.map((d) => [d.eleveId, { id: d.id, matiereId: d.matiereId }]));

  // Une carte par couple (encadrant, matière) : par défaut, ajouté, ou qui encadre déjà.
  const cle = (p: string, m: string) => `${p}|${m}`;
  const cartes = new Map<string, { personneId: string; matiereId: string; parDefaut: Set<string>; ajoute: boolean }>();
  const carte = (personneId: string, matiereId: string) => {
    const k = cle(personneId, matiereId);
    if (!cartes.has(k)) cartes.set(k, { personneId, matiereId, parDefaut: new Set(), ajoute: false });
    return cartes.get(k)!;
  };
  for (const d of defaut) carte(d.personneId, d.matiereId).parDefaut.add(d.classeId);
  for (const a of ajoutes) carte(a.personneId, a.matiereId).ajoute = true;
  for (const e of eleves) if (e.encadrantId && e.matiereId) carte(e.encadrantId, e.matiereId);

  const ids = [...new Set([...cartes.values()].map((c) => c.personneId))];
  // Un encadrant de démonstration n'a pas de carte dans l'écran réel.
  const noms = ids.length
    ? new Map(
        (
          await base
            .select({ id: personnes.id, prenom: personnes.prenom, nom: personnes.nom })
            .from(personnes)
            .where(and(inArray(personnes.id, ids), eq(personnes.demonstration, false)))
        ).map((p) => [p.id, p])
      )
    : new Map<string, { prenom: string; nom: string }>();
  for (const [k, c] of cartes) if (!noms.has(c.personneId)) cartes.delete(k);
  const rangDeMatiere = new Map(lesMatieres.map((m, i) => [m.id, i]));

  const encadrants: EncadrantTipe[] = [...cartes.values()]
    .map((c) => ({
      personneId: c.personneId,
      prenom: noms.get(c.personneId)?.prenom ?? '',
      nom: noms.get(c.personneId)?.nom ?? '',
      matiereId: c.matiereId,
      parDefaut: [...c.parDefaut],
      ajoute: c.ajoute
    }))
    .sort((a, b) => (rangDeMatiere.get(a.matiereId) ?? 99) - (rangDeMatiere.get(b.matiereId) ?? 99) || a.nom.localeCompare(b.nom, 'fr'));

  return {
    annee,
    classes: lesClasses,
    matieres: lesMatieres,
    encadrants,
    eleves: eleves.map((e) => ({ ...e, titre: e.titre ?? null, encadrantId: e.encadrantId ?? null, matiereId: e.matiereId ?? null, demande: demandeDe.get(e.eleveId) ?? null }))
  };
}

/** **Ce (professeur, matière) encadre-t-il cette année ?** Par défaut quelque part, ou ajouté. */
export async function estEncadrant(base: Base | Transaction, annee: string, personneId: string, matiereId: string): Promise<boolean> {
  const [ajoute] = await base
    .select({ p: tipeEncadrants.personneId })
    .from(tipeEncadrants)
    .where(and(eq(tipeEncadrants.annee, annee), eq(tipeEncadrants.personneId, personneId), eq(tipeEncadrants.matiereId, matiereId)))
    .limit(1);
  if (ajoute) return true;
  const [defaut] = await base
    .select({ p: affectations.personneId })
    .from(affectations)
    .innerJoin(matieres, eq(matieres.id, affectations.matiereId))
    .where(and(eq(affectations.annee, annee), eq(affectations.personneId, personneId), eq(affectations.matiereId, matiereId), eq(matieres.tipe, true)))
    .limit(1);
  return !!defaut;
}

/** Un déplacement : l'encadrant d'avant et celui d'après. Le dossier de l'élève suit (lot 7). */
export interface Deplacement {
  eleveId: string;
  avant: string | null;
  apres: string | null;
}

export type GesteRefuse = 'encadrant_inconnu' | 'eleve_hors_tipe' | 'matiere_hors_tipe' | 'professeur_inconnu' | 'encadrant_par_defaut';

/** Les élèves inscrits cette année dans une classe du TIPE, parmi ceux-là. */
async function elevesDuTipe(tx: Base | Transaction, annee: string, eleveIds: string[]): Promise<Set<string>> {
  if (!eleveIds.length) return new Set();
  const classeIds = (await classesDuTipe(tx, annee)).map((c) => c.id);
  if (!classeIds.length) return new Set();
  const l = await tx
    .select({ id: inscriptions.personneId })
    .from(inscriptions)
    .where(and(eq(inscriptions.annee, annee), inArray(inscriptions.personneId, eleveIds), inArray(inscriptions.classeId, classeIds)));
  return new Set(l.map((e) => e.id));
}

/**
 * **Cocher des élèves dans la carte d'un encadrant** : ils passent sous lui,
 * dans sa matière. Cocher un élève encadré ailleurs le déplace. Une demande
 * de changement vers cette matière se tient alors pour acceptée.
 */
export async function encadrer(
  base: Base,
  annee: string,
  par: string,
  encadrant: { personneId: string; matiereId: string },
  eleveIds: string[]
): Promise<{ ok: true; deplacements: Deplacement[] } | { ok: false; error: GesteRefuse }> {
  return base.transaction(async (tx) => {
    if (!(await estEncadrant(tx, annee, encadrant.personneId, encadrant.matiereId))) return { ok: false as const, error: 'encadrant_inconnu' as const };
    const pris = await elevesDuTipe(tx, annee, eleveIds);
    if (eleveIds.some((id) => !pris.has(id))) return { ok: false as const, error: 'eleve_hors_tipe' as const };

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
    // La demande qui voulait cette matière est satisfaite par le geste même.
    if (deplacements.length) {
      await tx
        .update(tipeDemandes)
        .set({ issue: 'acceptee', trancheePar: par, trancheeLe: maintenant })
        .where(
          and(
            eq(tipeDemandes.annee, annee),
            isNull(tipeDemandes.issue),
            eq(tipeDemandes.matiereId, encadrant.matiereId),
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

/** **Ajouter un encadrant** : un professeur, dans une matière du TIPE. */
export async function ajouterEncadrant(
  base: Base,
  annee: string,
  par: string,
  personneId: string,
  matiereId: string
): Promise<{ ok: true } | { ok: false; error: GesteRefuse }> {
  const [m] = await base.select({ tipe: matieres.tipe }).from(matieres).where(eq(matieres.id, matiereId)).limit(1);
  if (!m?.tipe) return { ok: false, error: 'matiere_hors_tipe' };
  const [p] = await base.select({ statut: personnes.statut }).from(personnes).where(eq(personnes.id, personneId)).limit(1);
  if (!p || p.statut !== 'enseignant') return { ok: false, error: 'professeur_inconnu' };
  await base.insert(tipeEncadrants).values({ annee, personneId, matiereId, ajoutePar: par }).onConflictDoNothing();
  return { ok: true };
}

/**
 * **Retirer un encadrant ajouté.** Ses élèves reviennent à l'encadrant par
 * défaut de leur classe dans la matière, ou à personne s'il n'y en a pas.
 * Un encadrant par défaut ne se retire pas : il l'est par son affectation.
 */
export async function retirerEncadrant(
  base: Base,
  annee: string,
  par: string,
  personneId: string,
  matiereId: string
): Promise<{ ok: true; deplacements: Deplacement[] } | { ok: false; error: GesteRefuse }> {
  return base.transaction(async (tx) => {
    const [ligne] = await tx
      .select({ p: tipeEncadrants.personneId })
      .from(tipeEncadrants)
      .where(and(eq(tipeEncadrants.annee, annee), eq(tipeEncadrants.personneId, personneId), eq(tipeEncadrants.matiereId, matiereId)))
      .limit(1);
    if (!ligne) return { ok: false as const, error: 'encadrant_par_defaut' as const };
    await tx
      .delete(tipeEncadrants)
      .where(and(eq(tipeEncadrants.annee, annee), eq(tipeEncadrants.personneId, personneId), eq(tipeEncadrants.matiereId, matiereId)));
    // Encore encadrant par défaut ailleurs dans cette matière : ses élèves restent.
    if (await estEncadrant(tx, annee, personneId, matiereId)) return { ok: true as const, deplacements: [] };
    return { ok: true as const, deplacements: await rendreAuxEncadrantsParDefaut(tx, annee, par, personneId, matiereId) };
  });
}

/**
 * **Les élèves d'un encadrant qui n'encadre plus** reviennent à l'encadrant
 * par défaut de leur classe dans la matière (plan § 5, un départ).
 */
export async function rendreAuxEncadrantsParDefaut(
  tx: Base | Transaction,
  annee: string,
  par: string,
  personneId: string,
  matiereId: string
): Promise<Deplacement[]> {
  const siens = await tx
    .select({ eleveId: tipeSujets.eleveId, classeId: inscriptions.classeId })
    .from(tipeSujets)
    .innerJoin(inscriptions, and(eq(inscriptions.personneId, tipeSujets.eleveId), eq(inscriptions.annee, tipeSujets.annee)))
    .where(and(eq(tipeSujets.annee, annee), eq(tipeSujets.encadrantId, personneId), eq(tipeSujets.matiereId, matiereId)));
  if (!siens.length) return [];
  const defaut = await encadrantsParDefaut(tx, annee, [...new Set(siens.map((s) => s.classeId))]);
  const maintenant = new Date();
  const deplacements: Deplacement[] = [];
  for (const s of siens) {
    const suivant = defaut.find((d) => d.classeId === s.classeId && d.matiereId === matiereId && d.personneId !== personneId)?.personneId ?? null;
    await tx
      .update(tipeSujets)
      .set({ encadrantId: suivant, matiereId: suivant ? matiereId : null, encadrePar: par, encadreLe: maintenant })
      .where(and(eq(tipeSujets.annee, annee), eq(tipeSujets.eleveId, s.eleveId)));
    deplacements.push({ eleveId: s.eleveId, avant: personneId, apres: suivant });
  }
  return deplacements;
}

/** Les professeurs qu'on peut ajouter : tout enseignant du centre. */
export async function professeursDuCentre(base: Base): Promise<Array<{ id: string; prenom: string; nom: string }>> {
  return base
    .select({ id: personnes.id, prenom: personnes.prenom, nom: personnes.nom })
    .from(personnes)
    .where(and(eq(personnes.statut, 'enseignant'), eq(personnes.demonstration, false)))
    .orderBy(asc(personnes.nom), asc(personnes.prenom));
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
