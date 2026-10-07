/**
 * **Le programme de colle de la semaine** (chantier 0.28).
 *
 * Le professeur de la matière dans la classe le pose, vers la fin de la
 * semaine qui précède ; il vaut pour toutes les colles de la matière cette
 * semaine-là. Les colleurs le lisent dans la *Planche*, sans l'écrire ; les
 * élèves, dans *Mes colles*.
 *
 * Le contenu est ce que le professeur a écrit : les notions dans la forme du
 * cahier (un titre, ou des entrées du corpus), le détail tel quel. La ligne
 * d'en-tête des PDF s'en calcule (`ligneDuProgramme`), elle ne se stocke pas.
 */
import { and, asc, eq, inArray, isNotNull } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type * as schema from '@/db/schema';
import {
  affectations,
  classes,
  collesCreneaux,
  collesLignes,
  collesProgrammesSemaine,
  colloscopes,
  inscriptions,
  matieres,
  personnes,
  type ModeDeCahier,
  type NotionDuCahier
} from '@/db/schema';
import { LONGUEUR_MAXIMALE, NOTIONS_MAXIMALES, lireLaNotion } from '@/lib/lms/cahier-regles';
import { jourDecale, rangDuJour } from '@/lib/sis/recurrence';
import { lundiDe } from '@/lib/sis/colles-dates';

type Base = PostgresJsDatabase<typeof schema>;

export interface ProgrammeEcrit {
  classeId: string;
  matiereId: string;
  /** Le lundi de la semaine où il s'applique. */
  semaine: string;
  notions: NotionDuCahier[];
  mode: ModeDeCahier;
  details: string;
}

export type LectureDuProgramme = { ok: true; programme: ProgrammeEcrit } | { ok: false; error: string; champ: string };

const JOUR = /^\d{4}-\d{2}-\d{2}$/;

/** L'envoi du professeur, tel qu'écrit. Au moins une notion : le titre. Pur. */
export function lireLeProgramme(corps: Record<string, unknown>): LectureDuProgramme {
  const classeId = typeof corps.classeId === 'string' ? corps.classeId : '';
  const matiereId = typeof corps.matiereId === 'string' ? corps.matiereId : '';
  if (!classeId) return { ok: false, error: 'classe_absente', champ: 'classeId' };
  if (!matiereId) return { ok: false, error: 'matiere_absente', champ: 'matiereId' };
  const semaine = typeof corps.semaine === 'string' ? corps.semaine : '';
  if (!JOUR.test(semaine) || rangDuJour(semaine) !== 0) return { ok: false, error: 'semaine_illisible', champ: 'semaine' };
  const mode = corps.mode;
  if (mode !== 'riche' && mode !== 'markdown') return { ok: false, error: 'mode_inconnu', champ: 'mode' };
  const details = typeof corps.details === 'string' ? corps.details.replace(/\r\n?/g, '\n') : '';
  if (details.length > LONGUEUR_MAXIMALE) return { ok: false, error: 'texte_trop_long', champ: 'details' };
  const brutes = corps.notions;
  if (!Array.isArray(brutes) || brutes.length > NOTIONS_MAXIMALES) return { ok: false, error: 'notions_illisibles', champ: 'notions' };
  const notions = brutes.map(lireLaNotion);
  if (notions.some((n) => !n)) return { ok: false, error: 'notions_illisibles', champ: 'notions' };
  if (notions.length === 0) return { ok: false, error: 'titre_absent', champ: 'notions' };
  return { ok: true, programme: { classeId, matiereId, semaine, notions: notions as NotionDuCahier[], mode, details } };
}

/** La ligne d'en-tête d'une planche : les notions, jointes. Pur. */
export function ligneDuProgramme(notions: Array<{ texte: string }>): string | null {
  const ligne = notions.map((n) => n.texte.trim()).filter(Boolean).join(' ; ');
  return ligne || null;
}

/** La semaine qu'on prépare : la suivante. Pur. */
export const semaineSuivante = (aujourdhui: string) => jourDecale(lundiDe(aujourdhui), 7);

export interface CoursDeColle {
  classeId: string;
  classe: string;
  matiereId: string;
  matiere: string;
}

/**
 * **Les cours dont une personne pose le programme** : ses affectations de
 * l'année dont la classe a des colles de la matière au colloscope.
 */
export async function coursDeColleDuProfesseur(base: Base, personneId: string, annee: string): Promise<CoursDeColle[]> {
  const siennes = await base
    .select({ classeId: classes.id, classe: classes.nom, matiereId: matieres.id, matiere: matieres.nom })
    .from(affectations)
    .innerJoin(classes, eq(classes.id, affectations.classeId))
    .innerJoin(matieres, eq(matieres.id, affectations.matiereId))
    .where(and(eq(affectations.personneId, personneId), eq(affectations.annee, annee), isNotNull(affectations.matiereId)))
    .orderBy(asc(classes.nom), asc(matieres.nom));
  if (!siennes.length) return [];
  const avecColles = await base
    .selectDistinct({ classeId: colloscopes.classeId, matiereId: collesCreneaux.matiereId })
    .from(collesCreneaux)
    .innerJoin(collesLignes, eq(collesLignes.id, collesCreneaux.ligneId))
    .innerJoin(colloscopes, eq(colloscopes.id, collesLignes.colloscopeId))
    .where(and(eq(colloscopes.annee, annee), inArray(colloscopes.classeId, [...new Set(siennes.map((s) => s.classeId))])));
  const cles = new Set(avecColles.map((x) => `${x.classeId}|${x.matiereId}`));
  const vus = new Set<string>();
  return siennes.filter((s) => {
    const cle = `${s.classeId}|${s.matiereId}`;
    if (!cles.has(cle) || vus.has(cle)) return false;
    vus.add(cle);
    return true;
  });
}

export async function leProgrammeDeLaSemaine(base: Base, classeId: string, matiereId: string, semaine: string) {
  const [p] = await base
    .select()
    .from(collesProgrammesSemaine)
    .where(and(eq(collesProgrammesSemaine.classeId, classeId), eq(collesProgrammesSemaine.matiereId, matiereId), eq(collesProgrammesSemaine.semaine, semaine)))
    .limit(1);
  return p ?? null;
}

/** Posé ou remplacé. Rend `premiere` à la première publication. */
/**
 * **Le programme figé** (0.10.6, lot 3) : publié, il ne change plus à
 * partir du lundi 0 h de sa semaine, heure du centre. Jamais publié, il peut
 * encore l'être — mieux vaut tard qu'une semaine sans programme (Sadik,
 * 7 oct.). Une règle, pas une tâche : rien ne se passe à minuit. Pur.
 */
export function programmeFige(semaine: string, aujourdhui: string, publie: boolean): boolean {
  return publie && aujourdhui >= semaine;
}

export async function publierLeProgramme(base: Base, p: ProgrammeEcrit, auteur: string): Promise<{ premiere: boolean }> {
  const avant = await leProgrammeDeLaSemaine(base, p.classeId, p.matiereId, p.semaine);
  const champs = { notions: p.notions, mode: p.mode, details: p.details, auteur };
  if (avant) {
    await base
      .update(collesProgrammesSemaine)
      .set({ ...champs, modifieLe: new Date() })
      .where(and(eq(collesProgrammesSemaine.classeId, p.classeId), eq(collesProgrammesSemaine.matiereId, p.matiereId), eq(collesProgrammesSemaine.semaine, p.semaine)));
    return { premiere: false };
  }
  await base.insert(collesProgrammesSemaine).values({ classeId: p.classeId, matiereId: p.matiereId, semaine: p.semaine, ...champs });
  return { premiere: true };
}

/** Les programmes d'une classe pour une semaine, matière par matière — ce que l'élève lit. */
export async function programmesDeLaClasse(base: Base, classeId: string, semaine: string) {
  return base
    .select({
      matiereId: collesProgrammesSemaine.matiereId,
      matiere: matieres.nom,
      notions: collesProgrammesSemaine.notions,
      mode: collesProgrammesSemaine.mode,
      details: collesProgrammesSemaine.details
    })
    .from(collesProgrammesSemaine)
    .innerJoin(matieres, eq(matieres.id, collesProgrammesSemaine.matiereId))
    .where(and(eq(collesProgrammesSemaine.classeId, classeId), eq(collesProgrammesSemaine.semaine, semaine)))
    .orderBy(asc(matieres.nom));
}

/** Les adresses des colleurs de la matière dans la classe, au colloscope de l'année. */
export async function colleursDeLaMatiere(base: Base, classeId: string, matiereId: string, annee: string): Promise<string[]> {
  const lignes = await base
    .selectDistinct({ email: personnes.email })
    .from(collesCreneaux)
    .innerJoin(collesLignes, eq(collesLignes.id, collesCreneaux.ligneId))
    .innerJoin(colloscopes, eq(colloscopes.id, collesLignes.colloscopeId))
    .innerJoin(personnes, eq(personnes.id, collesCreneaux.colleurId))
    .where(and(eq(colloscopes.classeId, classeId), eq(colloscopes.annee, annee), eq(collesCreneaux.matiereId, matiereId)));
  return lignes.map((l) => l.email).filter((e): e is string => !!e);
}

/** Les adresses des élèves inscrits dans la classe cette année. */
export async function elevesDeLaClasse(base: Base, classeId: string, annee: string): Promise<string[]> {
  const lignes = await base
    .select({ email: personnes.email })
    .from(inscriptions)
    .innerJoin(personnes, eq(personnes.id, inscriptions.personneId))
    .where(and(eq(inscriptions.classeId, classeId), eq(inscriptions.annee, annee)));
  return lignes.map((l) => l.email).filter((e): e is string => !!e);
}
