/**
 * **Les formulaires, en base** (chantier 0.68, lot 2) — sondages du Mur et
 * quiz du LMS : les écrire, les ouvrir à leur public, recevoir une réponse
 * (corrigée au serveur pour un quiz), en lire les résultats.
 *
 * - **Une version par définition reçue** : modifier un formulaire qui a déjà
 *   des réponses en pose une nouvelle ; une copie se relit et se corrige sur
 *   la sienne.
 * - **L'anonymat est réel** : la réponse ne porte pas son auteur ; que la
 *   personne a répondu se garde à part (`formulaires_participations`).
 * - **L'élève ne reçoit pas les bonnes réponses** avant que la correction
 *   lui soit due (`correction` : aussitôt, à la fermeture, jamais).
 */
import { and, asc, eq, sql } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import {
  formulaires,
  formulairesClasses,
  formulairesCohortes,
  formulairesParticipations,
  formulairesPersonnes,
  formulairesReponses,
  formulairesVersions,
  personnes
} from '@/db/schema';
import { corriger, questionsDe, sansCorrection, type Correction, type Definition } from '@/lib/formulaires/definition';
import { nomAffiche } from '@/lib/sis/noms';

type Base = ReturnType<typeof baseSis>;
type Tx = Parameters<Parameters<Base['transaction']>[0]>[0];
type Lecteur = Base | Tx;

export type Nature = 'sondage' | 'quiz';
export type Espace = 'mur' | 'lms';
export type MomentDeCorrection = 'aussitot' | 'a_la_fermeture' | 'jamais';

export interface PublicDuFormulaire {
  classes: string[];
  cohortes: string[];
  personnes: string[];
}

export interface Reglages {
  titre: string;
  /** L'accueil d'un quiz : ce qu'il évalue, ce qu'il suppose acquis. */
  description: string | null;
  prerequis: string | null;
  definition: Definition;
  anonyme: boolean;
  modifiable: boolean;
  correction: MomentDeCorrection;
  ouvreLe: Date | null;
  fermeLe: Date | null;
}

/** **Créer** — en brouillon : il ne s'ouvre qu'une fois publié. */
export async function creerLeFormulaire(
  tx: Tx,
  f: Reglages & { nature: Nature; espace: Espace; categorie: string | null; annee: string; auteur: string; matiereId: string | null; public: PublicDuFormulaire }
): Promise<string> {
  const id = crypto.randomUUID();
  await tx.insert(formulaires).values({
    id,
    nature: f.nature,
    espace: f.espace,
    categorie: f.categorie,
    annee: f.annee,
    auteur: f.auteur.toLowerCase(),
    titre: f.titre,
    description: f.description,
    prerequis: f.prerequis,
    matiereId: f.matiereId,
    definition: f.definition,
    anonyme: f.anonyme,
    modifiable: f.anonyme ? false : f.modifiable,
    correction: f.correction,
    ouvreLe: f.ouvreLe,
    fermeLe: f.fermeLe
  });
  await tx.insert(formulairesVersions).values({ formulaireId: id, version: 1, definition: f.definition });
  await poserLePublic(tx, id, f.public);
  return id;
}

/**
 * **Corriger un formulaire** — une définition changée pose une nouvelle
 * version si l'ancienne a déjà reçu des réponses ; sinon, elle la remplace.
 * L'anonymat ne change plus une fois une réponse reçue.
 */
export async function modifierLeFormulaire(tx: Tx, id: string, r: Reglages & { public?: PublicDuFormulaire }): Promise<'ok' | 'introuvable' | 'anonymat_fige'> {
  const [f] = await tx.select().from(formulaires).where(eq(formulaires.id, id)).limit(1);
  if (!f) return 'introuvable';
  const [{ n }] = await tx.select({ n: sql<number>`count(*)::int` }).from(formulairesReponses).where(eq(formulairesReponses.formulaireId, id));
  if (n > 0 && r.anonyme !== f.anonyme) return 'anonymat_fige';
  let version = f.version;
  if (JSON.stringify(r.definition) !== JSON.stringify(f.definition)) {
    const [{ recues }] = await tx
      .select({ recues: sql<number>`count(*)::int` })
      .from(formulairesReponses)
      .where(and(eq(formulairesReponses.formulaireId, id), eq(formulairesReponses.version, f.version)));
    if (recues > 0) {
      version = f.version + 1;
      await tx.insert(formulairesVersions).values({ formulaireId: id, version, definition: r.definition });
    } else {
      await tx.update(formulairesVersions).set({ definition: r.definition, poseeLe: new Date() }).where(and(eq(formulairesVersions.formulaireId, id), eq(formulairesVersions.version, f.version)));
    }
  }
  await tx
    .update(formulaires)
    .set({ titre: r.titre, description: r.description, prerequis: r.prerequis, definition: r.definition, version, anonyme: r.anonyme, modifiable: r.anonyme ? false : r.modifiable, correction: r.correction, ouvreLe: r.ouvreLe, fermeLe: r.fermeLe, modifieLe: new Date() })
    .where(eq(formulaires.id, id));
  if (r.public) await poserLePublic(tx, id, r.public);
  return 'ok';
}

async function poserLePublic(tx: Tx, id: string, p: PublicDuFormulaire): Promise<void> {
  await tx.delete(formulairesClasses).where(eq(formulairesClasses.formulaireId, id));
  await tx.delete(formulairesCohortes).where(eq(formulairesCohortes.formulaireId, id));
  await tx.delete(formulairesPersonnes).where(eq(formulairesPersonnes.formulaireId, id));
  if (p.classes.length) await tx.insert(formulairesClasses).values([...new Set(p.classes)].map((classeId) => ({ formulaireId: id, classeId })));
  if (p.cohortes.length) await tx.insert(formulairesCohortes).values([...new Set(p.cohortes)].map((cohorteId) => ({ formulaireId: id, cohorteId })));
  if (p.personnes.length) await tx.insert(formulairesPersonnes).values([...new Set(p.personnes)].map((personneId) => ({ formulaireId: id, personneId })));
}

export async function publicDe(base: Lecteur, id: string): Promise<PublicDuFormulaire> {
  const [c, k, p] = await Promise.all([
    base.select({ id: formulairesClasses.classeId }).from(formulairesClasses).where(eq(formulairesClasses.formulaireId, id)),
    base.select({ id: formulairesCohortes.cohorteId }).from(formulairesCohortes).where(eq(formulairesCohortes.formulaireId, id)),
    base.select({ id: formulairesPersonnes.personneId }).from(formulairesPersonnes).where(eq(formulairesPersonnes.formulaireId, id))
  ]);
  return { classes: c.map((x) => x.id), cohortes: k.map((x) => x.id), personnes: p.map((x) => x.id) };
}

/** **Le public, en personnes** : les élèves de ses classes (de son année), les membres de ses activités, ses personnes. */
const membresDuPublic = (id: string) => sql`
  SELECT i.personne_id FROM formulaires_classes fc JOIN formulaires f ON f.id = fc.formulaire_id
    JOIN inscriptions i ON i.classe_id = fc.classe_id AND i.annee = f.annee WHERE fc.formulaire_id = ${id}
  UNION SELECT m.personne_id FROM formulaires_cohortes fk JOIN cohortes_membres m ON m.cohorte_id = fk.cohorte_id WHERE fk.formulaire_id = ${id}
  UNION SELECT fp.personne_id FROM formulaires_personnes fp WHERE fp.formulaire_id = ${id}`;

export async function estDuPublic(base: Lecteur, id: string, personneId: string): Promise<boolean> {
  const [r] = (await base.execute(sql`SELECT EXISTS (SELECT 1 FROM (${membresDuPublic(id)}) p WHERE p.personne_id = ${personneId}) AS dedans`)) as unknown as Array<{ dedans: boolean }>;
  return !!r?.dedans;
}

export type EtatDOuverture = 'brouillon' | 'a_venir' | 'ouvert' | 'ferme' | 'retire';

export function etatDOuverture(f: { publieLe: Date | null; retireLe: Date | null; ouvreLe: Date | null; fermeLe: Date | null }, maintenant: Date): EtatDOuverture {
  if (f.retireLe) return 'retire';
  if (!f.publieLe) return 'brouillon';
  if (f.ouvreLe && maintenant < f.ouvreLe) return 'a_venir';
  if (f.fermeLe && maintenant >= f.fermeLe) return 'ferme';
  return 'ouvert';
}

/** **La correction est-elle due à l'élève ?** Un quiz seulement, selon son réglage. */
export function correctionDue(f: { nature: Nature; correction: MomentDeCorrection }, etat: EtatDOuverture, aRepondu: boolean): boolean {
  if (f.nature !== 'quiz' || f.correction === 'jamais') return false;
  if (f.correction === 'aussitot') return aRepondu;
  return etat === 'ferme';
}

export interface FormulaireDuRepondant {
  id: string;
  nature: Nature;
  titre: string;
  description: string | null;
  prerequis: string | null;
  etat: EtatDOuverture;
  ouvreLe: string | null;
  fermeLe: string | null;
  anonyme: boolean;
  modifiable: boolean;
  /** La définition qu'il remplit — sans les bonnes réponses tant qu'elles ne lui sont pas dues. */
  definition: Definition;
  aRepondu: boolean;
  /** Sa réponse (jamais pour un formulaire anonyme), et sa correction quand elle est due. */
  /**
   * Sa réponse (jamais pour un formulaire anonyme). La note d'un quiz dès la
   * copie rendue (0.68.2) ; le détail par question quand la correction est due.
   */
  reponse: { donnees: Record<string, unknown>; note: number | null; bonnes: number | null; total: number | null; points?: number | null; bareme?: number | null; parQuestion?: Record<string, boolean> } | null;
}

/** **Ce que lit qui répond** : le formulaire, sa propre réponse, la correction quand elle est due. */
export async function formulaireDuRepondant(base: Base, id: string, personneId: string, maintenant: Date): Promise<FormulaireDuRepondant | null> {
  const [f] = await base.select().from(formulaires).where(eq(formulaires.id, id)).limit(1);
  if (!f || !(await estDuPublic(base, id, personneId))) return null;
  const etat = etatDOuverture(f, maintenant);
  if (etat === 'brouillon' || etat === 'retire') return null;
  const [participation] = await base
    .select()
    .from(formulairesParticipations)
    .where(and(eq(formulairesParticipations.formulaireId, id), eq(formulairesParticipations.personneId, personneId)))
    .limit(1);
  const [r] = f.anonyme
    ? []
    : await base
        .select()
        .from(formulairesReponses)
        .where(and(eq(formulairesReponses.formulaireId, id), eq(formulairesReponses.personneId, personneId)))
        .limit(1);
  const due = correctionDue(f, etat, !!participation);
  // La définition de sa copie, s'il en a une ; sinon la courante.
  const definition = r ? await definitionDeLaVersion(base, id, r.version) : (f.definition as Definition);
  return {
    id: f.id,
    nature: f.nature,
    titre: f.titre,
    description: f.description,
    prerequis: f.prerequis,
    etat,
    ouvreLe: f.ouvreLe?.toISOString() ?? null,
    fermeLe: f.fermeLe?.toISOString() ?? null,
    anonyme: f.anonyme,
    modifiable: f.modifiable && etat === 'ouvert',
    definition: due ? definition : sansCorrection(definition),
    aRepondu: !!participation,
    reponse: r
      ? {
          donnees: r.donnees as Record<string, unknown>,
          note: r.note !== null ? Number(r.note) : null,
          bonnes: r.bonnes,
          total: r.total,
          points: r.points !== null ? Number(r.points) : null,
          bareme: r.bareme !== null ? Number(r.bareme) : null,
          ...(due ? { parQuestion: corriger(definition, r.donnees as Record<string, unknown>).parQuestion } : {})
        }
      : null
  };
}

async function definitionDeLaVersion(base: Lecteur, id: string, version: number): Promise<Definition> {
  const [v] = await base
    .select({ definition: formulairesVersions.definition })
    .from(formulairesVersions)
    .where(and(eq(formulairesVersions.formulaireId, id), eq(formulairesVersions.version, version)))
    .limit(1);
  return v.definition as Definition;
}

export type IssueDeReponse = { ok: true; correction: Correction | null } | { ok: false; erreur: 'introuvable' | 'pas_ouvert' | 'deja_repondu' | 'reponse_invalide' };

/** Ne garde que les réponses aux questions de la définition. */
function reponsesPropres(d: Definition, donnees: unknown): Record<string, unknown> | null {
  if (!donnees || typeof donnees !== 'object' || Array.isArray(donnees)) return null;
  const noms = new Set(questionsDe(d).map((q) => q.name));
  return Object.fromEntries(Object.entries(donnees as Record<string, unknown>).filter(([k]) => noms.has(k)));
}

/** **Répondre** — dans la fenêtre d'ouverture, une fois (ou de nouveau si la réponse se reprend). */
export async function repondre(base: Base, id: string, personneId: string, donnees: unknown, maintenant: Date): Promise<IssueDeReponse> {
  return base.transaction(async (tx) => {
    const [f] = await tx.select().from(formulaires).where(eq(formulaires.id, id)).for('update').limit(1);
    if (!f || !(await estDuPublic(tx, id, personneId))) return { ok: false, erreur: 'introuvable' } as const;
    if (etatDOuverture(f, maintenant) !== 'ouvert') return { ok: false, erreur: 'pas_ouvert' } as const;
    const definition = f.definition as Definition;
    const propres = reponsesPropres(definition, donnees);
    if (!propres) return { ok: false, erreur: 'reponse_invalide' } as const;
    const [deja] = await tx
      .select()
      .from(formulairesParticipations)
      .where(and(eq(formulairesParticipations.formulaireId, id), eq(formulairesParticipations.personneId, personneId)))
      .limit(1);
    if (deja && (f.anonyme || !f.modifiable)) return { ok: false, erreur: 'deja_repondu' } as const;
    const correction = f.nature === 'quiz' ? corriger(definition, propres) : null;
    const notee = {
      bonnes: correction?.bonnes ?? null,
      total: correction?.total ?? null,
      note: correction?.note === null || !correction ? null : correction.note.toFixed(2),
      // Le rapport du professeur (0.68.2) : les points, le barème, le détail par question.
      points: correction ? correction.points.toFixed(2) : null,
      bareme: correction ? correction.bareme.toFixed(2) : null,
      detail: correction ? correction.pointsParQuestion : null,
    };
    if (deja) {
      await tx
        .update(formulairesReponses)
        .set({ donnees: propres, version: f.version, ...notee, modifieeLe: maintenant })
        .where(and(eq(formulairesReponses.formulaireId, id), eq(formulairesReponses.personneId, personneId)));
    } else {
      await tx.insert(formulairesReponses).values({ id: crypto.randomUUID(), formulaireId: id, version: f.version, personneId: f.anonyme ? null : personneId, donnees: propres, ...notee, soumiseLe: maintenant });
      await tx.insert(formulairesParticipations).values({ formulaireId: id, personneId, reponduLe: maintenant });
    }
    return { ok: true, correction } as const;
  });
}

export interface ResultatsDuFormulaire {
  /** Combien le public compte, combien ont répondu. */
  attendus: number;
  repondu: number;
  copies: Array<{ personneId: string | null; nom: string | null; donnees: Record<string, unknown>; note: number | null; soumiseLe: string; points?: number | null; bareme?: number | null; detail?: Record<string, number> | null }>;
  /** Par question : pour les choix, le compte de chaque choix ; pour un quiz, la part de bonnes réponses. */
  questions: Array<{ name: string; titre: string; type: string; reponses: number; choix?: Record<string, number>; reussite?: number | null }>;
}

/** **Les résultats** — pour qui a écrit le formulaire (ou la direction). Anonyme : les copies sans nom. */
export async function resultatsDuFormulaire(base: Base, id: string): Promise<ResultatsDuFormulaire | null> {
  const [f] = await base.select().from(formulaires).where(eq(formulaires.id, id)).limit(1);
  if (!f) return null;
  const [attendus] = (await base.execute(sql`SELECT count(*)::int AS n FROM (${membresDuPublic(id)}) p`)) as unknown as Array<{ n: number }>;
  const [{ repondu }] = await base.select({ repondu: sql<number>`count(*)::int` }).from(formulairesParticipations).where(eq(formulairesParticipations.formulaireId, id));
  const lignes = await base
    .select({ personneId: formulairesReponses.personneId, nom: personnes.nom, prenom: personnes.prenom, donnees: formulairesReponses.donnees, note: formulairesReponses.note, points: formulairesReponses.points, bareme: formulairesReponses.bareme, detail: formulairesReponses.detail, version: formulairesReponses.version, soumiseLe: formulairesReponses.soumiseLe })
    .from(formulairesReponses)
    .leftJoin(personnes, eq(personnes.id, formulairesReponses.personneId))
    .where(eq(formulairesReponses.formulaireId, id))
    .orderBy(asc(personnes.nom), asc(personnes.prenom), asc(formulairesReponses.soumiseLe));
  const definition = f.definition as Definition;
  const versions = new Map<number, Definition>([[f.version, definition]]);
  for (const v of new Set(lignes.map((l) => l.version))) if (!versions.has(v)) versions.set(v, await definitionDeLaVersion(base, id, v));

  const questions = questionsDe(definition).map((q) => {
    const donnees = lignes.map((l) => (l.donnees as Record<string, unknown>)[q.name]).filter((x) => x !== undefined && x !== null && x !== '');
    const choix: Record<string, number> = {};
    if (['radiogroup', 'checkbox', 'boolean', 'rating'].includes(q.type)) for (const d of donnees) for (const v of Array.isArray(d) ? d : [d]) choix[String(v)] = (choix[String(v)] ?? 0) + 1;
    const notee = f.nature === 'quiz' && q.correctAnswer !== undefined;
    // Les copies qui ont reçu la question : une question ajoutée ne compte pas contre les copies d'avant.
    const recues = lignes.filter((l) => questionsDe(versions.get(l.version)!).some((x) => x.name === q.name));
    const justes = notee ? recues.filter((l) => corriger(versions.get(l.version)!, l.donnees as Record<string, unknown>).parQuestion[q.name]).length : 0;
    return {
      name: q.name,
      titre: q.title ?? q.name,
      type: q.type,
      reponses: donnees.length,
      ...(Object.keys(choix).length ? { choix } : {}),
      ...(notee ? { reussite: recues.length ? Math.round((justes * 1000) / recues.length) / 10 : null } : {})
    };
  });
  return {
    attendus: attendus?.n ?? 0,
    repondu,
    copies: lignes.map((l) => {
      // Le détail gardé (0.68.2) ; pour une copie d'avant, recalculé sur la version qu'elle a reçue.
      const recalcul = f.nature === 'quiz' && (l.detail === null || l.points === null) ? corriger(versions.get(l.version)!, l.donnees as Record<string, unknown>) : null;
      return {
        personneId: f.anonyme ? null : l.personneId,
        nom: f.anonyme || !l.nom ? null : nomAffiche(l.prenom ?? '', l.nom),
        donnees: l.donnees as Record<string, unknown>,
        note: l.note === null ? null : Number(l.note),
        soumiseLe: l.soumiseLe.toISOString(),
        ...(f.nature === 'quiz'
          ? {
              points: recalcul ? recalcul.points : Number(l.points),
              bareme: recalcul ? recalcul.bareme : Number(l.bareme),
              detail: recalcul ? recalcul.pointsParQuestion : (l.detail as Record<string, number>),
            }
          : {}),
      };
    }),
    questions
  };
}

export interface FormulaireListe {
  id: string;
  nature: Nature;
  titre: string;
  description: string | null;
  prerequis: string | null;
  auteur: string;
  etat: EtatDOuverture;
  ouvreLe: string | null;
  fermeLe: string | null;
  anonyme: boolean;
  /** Pour qui répond : a-t-il répondu, et sa note quand elle est due. */
  aRepondu: boolean;
  note: number | null;
  /** Pour qui gère : combien ont répondu. */
  reponses?: number;
}

/**
 * **Les formulaires d'un espace** — un écran du Mur (`categorie`), un cours
 * (`classeId`, `matiereId`) ou une activité (`cohorteId`). Qui répond n'en
 * voit que les publiés dont il est le public ; qui gère (`gerer`) les voit
 * tous, brouillons compris.
 */
export async function formulairesDeLEspace(
  base: Base,
  o: { espace: Espace; annee: string; categorie?: string; classeId?: string; matiereId?: string; cohorteId?: string; personneId: string | null; gerer: boolean; lire?: boolean },
  maintenant: Date
): Promise<FormulaireListe[]> {
  const lignes = (await base.execute(sql`
    SELECT f.*, (SELECT count(*)::int FROM formulaires_participations p WHERE p.formulaire_id = f.id) AS reponses
      FROM formulaires f
     WHERE f.espace = ${o.espace} AND f.annee = ${o.annee}
       ${o.categorie ? sql`AND f.categorie = ${o.categorie}` : sql``}
       ${o.matiereId ? sql`AND f.matiere_id = ${o.matiereId}` : sql``}
       ${o.classeId ? sql`AND EXISTS (SELECT 1 FROM formulaires_classes c WHERE c.formulaire_id = f.id AND c.classe_id = ${o.classeId})` : sql``}
       ${o.cohorteId ? sql`AND EXISTS (SELECT 1 FROM formulaires_cohortes c WHERE c.formulaire_id = f.id AND c.cohorte_id = ${o.cohorteId})` : sql``}
       AND f.retire_le IS NULL
     ORDER BY coalesce(f.publie_le, f.cree_le) DESC
  `)) as unknown as Array<Record<string, unknown>>;
  const sortie: FormulaireListe[] = [];
  for (const l of lignes) {
    const f = {
      id: l.id as string,
      nature: l.nature as Nature,
      correction: l.correction as MomentDeCorrection,
      publieLe: l.publie_le ? new Date(l.publie_le as string) : null,
      retireLe: null,
      ouvreLe: l.ouvre_le ? new Date(l.ouvre_le as string) : null,
      fermeLe: l.ferme_le ? new Date(l.ferme_le as string) : null
    };
    const etat = etatDOuverture(f, maintenant);
    // Qui lit la catégorie (0.15.8) voit tout ce qui est publié, sans en être le public.
    if (!o.gerer && (etat === 'brouillon' || (!o.lire && (!o.personneId || !(await estDuPublic(base, f.id, o.personneId)))))) continue;
    let aRepondu = false;
    let note: number | null = null;
    if (o.personneId) {
      const [p] = await base
        .select()
        .from(formulairesParticipations)
        .where(and(eq(formulairesParticipations.formulaireId, f.id), eq(formulairesParticipations.personneId, o.personneId)))
        .limit(1);
      aRepondu = !!p;
      // La note d'un quiz dès la copie rendue (0.68.2), quel que soit le moment de la correction.
      if (aRepondu && !l.anonyme) {
        const [r] = await base
          .select({ note: formulairesReponses.note })
          .from(formulairesReponses)
          .where(and(eq(formulairesReponses.formulaireId, f.id), eq(formulairesReponses.personneId, o.personneId)))
          .limit(1);
        note = r?.note === null || r?.note === undefined ? null : Number(r.note);
      }
    }
    sortie.push({
      id: f.id,
      nature: f.nature,
      titre: l.titre as string,
      description: (l.description as string | null) ?? null,
      prerequis: (l.prerequis as string | null) ?? null,
      auteur: l.auteur as string,
      etat,
      ouvreLe: f.ouvreLe?.toISOString() ?? null,
      fermeLe: f.fermeLe?.toISOString() ?? null,
      anonyme: !!l.anonyme,
      aRepondu,
      note,
      ...(o.gerer || o.lire ? { reponses: l.reponses as number } : {})
    });
  }
  return sortie;
}

/** Publier, ou retirer. */
export async function publierLeFormulaire(base: Base, id: string, publier: boolean): Promise<void> {
  await base.update(formulaires).set(publier ? { publieLe: new Date(), modifieLe: new Date() } : { retireLe: new Date(), modifieLe: new Date() }).where(eq(formulaires.id, id));
}
