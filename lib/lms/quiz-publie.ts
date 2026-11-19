import { and, desc, eq, inArray, isNull, isNotNull, sql } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type * as schema from '@/db/schema';
import { formulaires, formulairesClasses, formulairesCohortes, formulairesParticipations, formulairesReponses, lmsPublications, lmsPublicationsClasses, lmsPublicationsCohortes } from '@/db/schema';
import { creerLeFormulaire, etatDOuverture, modifierLeFormulaire, type EtatDOuverture, type Reglages } from '@/lib/formulaires/en-base';
import { lireLeFichier, lireUnFormulaire, type FormulaireImporte } from '@/lib/formulaires/import';
import { verifierLaDefinition } from '@/lib/formulaires/definition';
import { instantDeLHeureMurale } from '@/lib/sis/horloge';
import type { Acteur } from '@/lib/lms/acces';
import { ContenuRefuse, estASoi, leQuiz, lesFiles, lireLeTexte } from '@/lib/lms/contenu';

/**
 * **Le quiz publié** (chantier 0.68.4) — un quiz se publie dans le fil d'un
 * cours ou d'une activité, catégorie *Quiz*.
 *
 * Sa référence est **un fichier du Contenu de l'auteur**, `Titre.quiz.json`,
 * au format `azcpge.formulaire`, que la publication désigne
 * (`lms_publications.quiz_document`). Elle porte en outre le quiz
 * que les élèves remplissent (`lms_publications.formulaire_id`) : tiré du
 * fichier à la publication, retiré du fichier à chaque enregistrement ; ses
 * copies y vivent, chacune à la version qu'elle a remplie.
 *
 * Le quiz suit sa publication : visible avec elle, pour son public, retiré
 * avec elle, rétabli avec elle.
 */
type Base = PostgresJsDatabase<typeof schema>;
type Tx = Parameters<Parameters<Base['transaction']>[0]>[0];

export { CATEGORIE_QUIZ } from '@/lib/lms/categorie-quiz';

export type LectureDuQuiz = { ok: true; quiz: FormulaireImporte['corps'] } | { ok: false; erreurs: string[] };

/** **Le texte d'un fichier quiz**, lu par la règle de l'import : un seul formulaire, un quiz. Pur. */
export function lireLeQuiz(texte: string): LectureDuQuiz {
  const contenu = lireLeFichier(texte);
  if (!contenu.ok) return { ok: false, erreurs: [contenu.erreur] };
  if (contenu.formulaires.length !== 1) return { ok: false, erreurs: [`formulaires : un seul quiz par fichier (${contenu.formulaires.length})`] };
  const [{ brut, enveloppe }] = contenu.formulaires;
  const l = lireUnFormulaire(brut, enveloppe);
  if (!l.ok) return l;
  if (l.formulaire.nature !== 'quiz') return { ok: false, erreurs: ['nature : ici, un « quiz »'] };
  const verdict = verifierLaDefinition(l.formulaire.corps.definition);
  if (!verdict.ok) return { ok: false, erreurs: [`questions : ${verdict.erreur} (${verdict.detail})`] };
  return { ok: true, quiz: l.formulaire.corps };
}

/** Les réglages du formulaire, les heures murales du fichier en instants par le fuseau du centre. Pur. */
export function reglagesDuQuiz(q: FormulaireImporte['corps'], fuseau: string): Reglages {
  return {
    titre: q.titre,
    description: q.description,
    prerequis: q.prerequis,
    definition: q.definition,
    anonyme: false,
    modifiable: q.modifiable,
    correction: q.correction,
    ouvreLe: q.ouvreLe ? instantDeLHeureMurale(q.ouvreLe, fuseau) : null,
    fermeLe: q.fermeLe ? instantDeLHeureMurale(q.fermeLe, fuseau) : null
  };
}

/**
 * **Poser le quiz d'une publication qui naît**, dans sa transaction : un
 * formulaire en brouillon, au public de la publication. Il s'ouvre quand
 * elle devient visible (`rendreLeQuizVisible`).
 */
export async function poserLeQuiz(
  tx: Tx,
  publicationId: string,
  p: { quiz: FormulaireImporte['corps']; document: string; fuseau: string; auteur: string; annee: string; matiereId: string; classeIds: string[]; cohorteIds: string[] }
): Promise<string> {
  const id = await creerLeFormulaire(tx, {
    ...reglagesDuQuiz(p.quiz, p.fuseau),
    nature: 'quiz',
    espace: 'lms',
    categorie: null,
    annee: p.annee,
    auteur: p.auteur,
    matiereId: p.matiereId,
    public: { classes: p.classeIds, cohortes: p.cohorteIds, personnes: [] }
  });
  await tx.update(lmsPublications).set({ formulaireId: id, quizDocument: p.document }).where(eq(lmsPublications.id, publicationId));
  return id;
}

/** La publication est visible : son quiz s'ouvre, s'il n'est pas déjà publié. */
export async function rendreLeQuizVisible(base: Base, publicationId: string): Promise<void> {
  const [pub] = await base.select({ formulaireId: lmsPublications.formulaireId }).from(lmsPublications).where(eq(lmsPublications.id, publicationId)).limit(1);
  if (!pub?.formulaireId) return;
  await base.update(formulaires).set({ publieLe: new Date(), retireLe: null }).where(and(eq(formulaires.id, pub.formulaireId), isNull(formulaires.publieLe)));
  await base.update(formulaires).set({ retireLe: null }).where(and(eq(formulaires.id, pub.formulaireId), isNotNull(formulaires.retireLe)));
}

/** Le public de la publication a changé : celui du quiz le suit. */
export async function suivreLePublic(tx: Tx | Base, publicationId: string): Promise<void> {
  const [pub] = await tx.select({ formulaireId: lmsPublications.formulaireId }).from(lmsPublications).where(eq(lmsPublications.id, publicationId)).limit(1);
  if (!pub?.formulaireId) return;
  const [classes, cohortes] = await Promise.all([
    tx.select({ id: lmsPublicationsClasses.classeId }).from(lmsPublicationsClasses).where(eq(lmsPublicationsClasses.publicationId, publicationId)),
    tx.select({ id: lmsPublicationsCohortes.cohorteId }).from(lmsPublicationsCohortes).where(eq(lmsPublicationsCohortes.publicationId, publicationId))
  ]);
  await tx.delete(formulairesClasses).where(eq(formulairesClasses.formulaireId, pub.formulaireId));
  await tx.delete(formulairesCohortes).where(eq(formulairesCohortes.formulaireId, pub.formulaireId));
  if (classes.length) await tx.insert(formulairesClasses).values(classes.map((c) => ({ formulaireId: pub.formulaireId!, classeId: c.id })));
  if (cohortes.length) await tx.insert(formulairesCohortes).values(cohortes.map((c) => ({ formulaireId: pub.formulaireId!, cohorteId: c.id })));
}

/** La publication part à la corbeille : son quiz se retire ; les copies restent. */
export async function retirerLeQuiz(tx: Tx | Base, formulaireId: string | null): Promise<void> {
  if (formulaireId) await tx.update(formulaires).set({ retireLe: new Date() }).where(eq(formulaires.id, formulaireId));
}

/** La publication est rétablie : son quiz revient, s'il était déjà paru. */
export async function retablirLeQuiz(base: Base, publicationId: string): Promise<void> {
  const [pub] = await base.select({ formulaireId: lmsPublications.formulaireId, publieeLe: lmsPublications.publieeLe }).from(lmsPublications).where(eq(lmsPublications.id, publicationId)).limit(1);
  if (pub?.formulaireId && pub.publieeLe) await base.update(formulaires).set({ retireLe: null }).where(eq(formulaires.id, pub.formulaireId));
}

/** Les quiz publiés qu'un fichier porte : ceux des publications de son auteur qui le désignent. */
export async function quizPubliesDuFichier(base: Base, auteur: string, document: string): Promise<string[]> {
  const lus = await base
    .select({ formulaireId: lmsPublications.formulaireId })
    .from(lmsPublications)
    .where(and(eq(lmsPublications.quizDocument, document), eq(lmsPublications.auteur, auteur.toLowerCase()), isNotNull(lmsPublications.formulaireId)));
  return lus.map((l) => l.formulaireId).filter((x): x is string => !!x);
}

/**
 * **Le fichier a été enregistré** : chaque quiz publié qui le porte se met à
 * jour — une nouvelle version si l'ancienne a reçu des copies. Un fichier
 * illisible ne touche à rien ; ses erreurs se rendent. `verifierSeulement` :
 * lire, sans écrire, avant d'enregistrer le fichier.
 */
export async function actualiserLesQuiz(
  base: Base,
  p: { auteur: string; document: string; texte: string; fuseau: string; verifierSeulement?: boolean }
): Promise<{ ok: true; quiz: string[] } | { ok: false; erreurs: string[] }> {
  const ids = await quizPubliesDuFichier(base, p.auteur, p.document);
  if (!ids.length) return { ok: true, quiz: [] };
  const l = lireLeQuiz(p.texte);
  if (!l.ok) return l;
  if (p.verifierSeulement) return { ok: true, quiz: ids };
  const reglages = reglagesDuQuiz(l.quiz, p.fuseau);
  await base.transaction(async (tx) => {
    for (const id of ids) await modifierLeFormulaire(tx, id, reglages);
  });
  // Le titre suit dans le fil.
  await base.update(lmsPublications).set({ titre: l.quiz.titre, modifieeLe: new Date() }).where(inArray(lmsPublications.formulaireId, ids));
  return { ok: true, quiz: ids };
}

/**
 * **Ouvrir le fichier d'un quiz** dans le Contenu de qui publie, et le lire.
 * Un fichier d'un autre compte (partagé) ne se publie pas : seul son
 * propriétaire l'écrit, et le quiz publié le suit.
 */
export async function ouvrirLeQuizDeLActeur(acteur: Acteur, document: string): Promise<LectureDuQuiz> {
  const f = await lesFiles(acteur);
  try {
    leQuiz(f, document);
  } catch (e) {
    if (e instanceof ContenuRefuse) return { ok: false, erreurs: ['quiz : fichier introuvable dans le Contenu'] };
    throw e;
  }
  if (!estASoi(f, document)) return { ok: false, erreurs: ['quiz : le fichier d’un autre compte ne se publie pas'] };
  return lireLeQuiz(await lireLeTexte(acteur, f, document));
}

/** **Le quiz sur la carte du fil** (0.68.4) : pour l'élève, à faire, rendu (et sa note), fermé ; pour qui l'écrit, ses copies. */
export interface EtatDuQuiz {
  ouverture: EtatDOuverture;
  rendu: boolean;
  note: number | null;
  copies?: number;
}

/** Une ligne de la carte, pure : ce que l'élève en voit, ou ce que l'auteur en compte. */
export function etatDuQuiz(f: { publieLe: Date | null; retireLe: Date | null; ouvreLe: Date | null; fermeLe: Date | null }, maintenant: Date, siens: { rendu: boolean; note: number | null } | null, copies?: number): EtatDuQuiz {
  return { ouverture: etatDOuverture(f, maintenant), rendu: !!siens?.rendu, note: siens?.note ?? null, ...(copies !== undefined ? { copies } : {}) };
}

/**
 * **Les états des quiz d'un fil**, par formulaire : `personneId` pour un
 * élève (sa copie, sa note — visible dès la copie rendue, 0.68.2) ; `ecrit`
 * pour ceux que l'acteur écrit (leurs copies).
 */
export async function etatsDesQuiz(base: Base, formulaireIds: string[], personneId: string | null, ecrit: Set<string>, maintenant: Date): Promise<Map<string, EtatDuQuiz>> {
  const etats = new Map<string, EtatDuQuiz>();
  if (!formulaireIds.length) return etats;
  const [lus, copies, siennes] = await Promise.all([
    base.select({ id: formulaires.id, publieLe: formulaires.publieLe, retireLe: formulaires.retireLe, ouvreLe: formulaires.ouvreLe, fermeLe: formulaires.fermeLe }).from(formulaires).where(inArray(formulaires.id, formulaireIds)),
    ecrit.size
      ? base.select({ id: formulairesParticipations.formulaireId, n: sql<number>`count(*)::int` }).from(formulairesParticipations).where(inArray(formulairesParticipations.formulaireId, [...ecrit])).groupBy(formulairesParticipations.formulaireId)
      : Promise.resolve([]),
    personneId
      ? base
          .select({ id: formulairesReponses.formulaireId, note: formulairesReponses.note })
          .from(formulairesReponses)
          .where(and(inArray(formulairesReponses.formulaireId, formulaireIds), eq(formulairesReponses.personneId, personneId)))
          .orderBy(desc(formulairesReponses.soumiseLe))
      : Promise.resolve([])
  ]);
  const nCopies = new Map(copies.map((c) => [c.id, c.n]));
  const sienne = new Map<string, { rendu: boolean; note: number | null }>();
  for (const r of siennes) if (!sienne.has(r.id)) sienne.set(r.id, { rendu: true, note: r.note === null ? null : Number(r.note) });
  for (const f of lus) etats.set(f.id, etatDuQuiz(f, maintenant, sienne.get(f.id) ?? null, ecrit.has(f.id) ? nCopies.get(f.id) ?? 0 : undefined));
  return etats;
}

/**
 * **La direction et le quiz d'une publication** (0.68.4) : les droits sont
 * ceux de la publication. Fermée à la direction par son auteur (0.20.7),
 * son quiz l'est aussi — ses résultats compris. Vrai : l'accès est refusé.
 */
export async function quizFermeA(base: Base, formulaireId: string, adresse: string): Promise<boolean> {
  const [pub] = await base.select({ auteur: lmsPublications.auteur, directionAccede: lmsPublications.directionAccede }).from(lmsPublications).where(eq(lmsPublications.formulaireId, formulaireId)).limit(1);
  return !!pub && !pub.directionAccede && pub.auteur.toLowerCase() !== adresse.toLowerCase();
}
