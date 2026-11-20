import type { NextRequest } from 'next/server';
import { and, eq, inArray } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type * as schema from '@/db/schema';
import { baseSis } from '@/db/client';
import { cohortes, cohortesAnimateurs, cohortesMembres, lmsDroits, lmsPublicationsClasses, lmsPublicationsCohortes } from '@/db/schema';
import type { Garde } from '@/lib/sis/garde';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, heureMuraleDuCentre, jourDuCentre } from '@/lib/sis/horloge';
import { personneParAdresse } from '@/lib/lms/groupes-en-base';
import {
  type Cours,
  type EspaceCommun,
  coursEnseignes,
  coursEtudies,
  espacesDuProfesseur,
  rangerLesCours,
  tousLesCours
} from '@/lib/lms/cours';
import { adresseeAuxEleves, dossierRacine, type Contexte } from '@/lib/lms/publications';
import { origineDe } from '@/lib/lms/origine';

type Base = PostgresJsDatabase<typeof schema>;

/**
 * **Ce qu'une route du LMS sait de qui la demande** : sa portée, ses cours,
 * ses espaces, et de quoi agir en son nom. Tout se calcule ici, côté serveur,
 * jamais sur ce que le navigateur prétend.
 */
export interface Acteur {
  base: Base;
  creds: StalwartCredentials;
  adresse: string;
  domaine: string;
  fuseau: string;
  anneeCourante: string;
  /** L'heure murale du centre, `AAAA-MM-JJTHH:MM`. */
  maintenant: string;
  tout: boolean;
  publier: boolean;
  administrer: boolean;
  /** Tous les cours qu'il voit, toutes années. */
  cours: Cours[];
  /** Ceux qu'il enseigne, toutes années. */
  enseignes: Cours[];
  /** Ses espaces communs de l'année. */
  espaces: EspaceCommun[];
  lmsId: string | null;
  origine: string;
  /** Ses cohortes (0.20.1) : celles dont il est membre, pour la vie ; celles qu'il a formées ou encadre. */
  cohortes: CohortesDeLActeur;
}

export interface CohortesDeLActeur {
  membre: Set<string>;
  /** Formées ou encadrées : le droit qu'elles lui donnent (`editer` pour le créateur). */
  animees: Map<string, string>;
}

/** Les cohortes d'une personne, toutes années : on en est membre pour la vie (Sadik, 27 sept.). */
export async function cohortesDeLActeur(base: Base, adresse: string, personneId: string | null): Promise<CohortesDeLActeur> {
  const [membre, formees, encadrees] = await Promise.all([
    personneId
      ? base.select({ id: cohortesMembres.cohorteId }).from(cohortesMembres).where(eq(cohortesMembres.personneId, personneId))
      : Promise.resolve([]),
    base
      .select({ id: cohortes.id })
      .from(cohortes)
      .where(and(eq(cohortes.origine, 'professeur'), eq(cohortes.creePar, adresse))),
    personneId
      ? base
          .select({ id: cohortes.id, droit: cohortes.droitAnimateurs })
          .from(cohortesAnimateurs)
          .innerJoin(cohortes, eq(cohortes.id, cohortesAnimateurs.cohorteId))
          .where(and(eq(cohortesAnimateurs.personneId, personneId), eq(cohortes.origine, 'professeur')))
      : Promise.resolve([])
  ]);
  const animees = new Map<string, string>(encadrees.map((c) => [c.id, c.droit]));
  for (const c of formees) animees.set(c.id, 'editer');
  return { membre: new Set(membre.map((m) => m.id)), animees };
}

export async function acteurDe(request: NextRequest, garde: Garde): Promise<Acteur | null> {
  const creds = await getStalwartCredentials(request);
  if (!creds) return null;
  return acteurPour(garde, creds, origineDe(request));
}

/**
 * **L'acteur d'une garde** (0.23.1) — celui de la session, ou celui d'une
 * autre adresse (`gardeDe`), pour demander à la règle si cette personne lit
 * une publication. Les identifiants et l'origine restent ceux de qui
 * demande : on ne parle à rien au nom de l'autre.
 */
export async function acteurPour(garde: Garde, creds: StalwartCredentials, origine: string): Promise<Acteur> {
  const base = baseSis();
  const { fuseau } = await lireLaConfiguration(base);
  const now = new Date();
  const anneeCourante = anneeScolaire(jourDuCentre(now, fuseau));
  const tout = !!garde.session.ecrans.lms?.consulter_tout;
  const publier = garde.peut('lms', 'publier');

  let cours: Cours[] = [];
  let enseignes: Cours[] = [];
  const personneId = tout ? null : await personneParAdresse(base, garde.adresse);
  if (tout) {
    cours = await tousLesCours(base);
  } else {
    if (personneId) {
      enseignes = publier ? await coursEnseignes(base, personneId) : [];
      cours = rangerLesCours([...enseignes, ...(await coursEtudies(base, personneId))]);
    }
  }

  return {
    base,
    creds,
    adresse: garde.adresse,
    domaine: garde.adresse.split('@')[1] ?? '',
    fuseau,
    anneeCourante,
    maintenant: heureMuraleDuCentre(now, fuseau),
    tout,
    publier,
    administrer: garde.peut('lms', 'administrer'),
    cours,
    enseignes,
    espaces: publier ? espacesDuProfesseur(enseignes.filter((c) => c.annee === anneeCourante)) : [],
    lmsId: await dossierRacine(base, 'compte'),
    origine,
    cohortes: await cohortesDeLActeur(base, garde.adresse, personneId)
  };
}

export function contexteDe(acteur: Acteur): Contexte {
  if (!acteur.lmsId) throw new Error('Le compte lms n’est pas encore préparé.');
  return {
    base: acteur.base,
    creds: acteur.creds,
    lmsId: acteur.lmsId,
    domaine: acteur.domaine,
    origine: acteur.origine
  };
}

export interface PublicationDroits {
  id: string;
  auteur: string;
  annee: string;
  matiereId: string;
  espace: string | null;
  publieeLe: Date | null;
  retireeLe: Date | null;
  /** L'auteur la ferme à la direction, et à l'administrateur avec elle (0.20.7). */
  directionAccede: boolean;
}

export interface Relations {
  classes: Map<string, string[]>;
  droits: Map<string, Array<{ adresse: string; acces: string }>>;
  cohortes: Map<string, string[]>;
  /** La fin de chaque cohorte visée : passée, c'est une archive. */
  finDe?: Map<string, string>;
}

/** Les classes visées et les droits accordés de quelques publications. */
export async function relationsDe(base: Base, ids: string[]): Promise<Relations> {
  const classes = new Map<string, string[]>();
  const droits = new Map<string, Array<{ adresse: string; acces: string }>>();
  const visees = new Map<string, string[]>();
  const finDe = new Map<string, string>();
  if (ids.length === 0) return { classes, droits, cohortes: visees, finDe };
  const [lc, ld, lk] = await Promise.all([
    base.select().from(lmsPublicationsClasses).where(inArray(lmsPublicationsClasses.publicationId, ids)),
    base.select().from(lmsDroits).where(inArray(lmsDroits.publicationId, ids)),
    base
      .select({ publicationId: lmsPublicationsCohortes.publicationId, cohorteId: lmsPublicationsCohortes.cohorteId, finLe: cohortes.finLe })
      .from(lmsPublicationsCohortes)
      .innerJoin(cohortes, eq(cohortes.id, lmsPublicationsCohortes.cohorteId))
      .where(inArray(lmsPublicationsCohortes.publicationId, ids))
  ]);
  for (const k of lk) finDe.set(k.cohorteId, k.finLe);
  for (const c of lc) classes.set(c.publicationId, [...(classes.get(c.publicationId) ?? []), c.classeId]);
  for (const d of ld) droits.set(d.publicationId, [...(droits.get(d.publicationId) ?? []), { adresse: d.adresse, acces: d.acces }]);
  for (const k of lk) visees.set(k.publicationId, [...(visees.get(k.publicationId) ?? []), k.cohorteId]);
  return { classes, droits, cohortes: visees, finDe };
}

/**
 * **Une publication d'archive** : adressée à des activités seules, toutes
 * passées leur fin. Elle ne s'écrit plus, pour personne (Sadik, 27 sept.).
 */
export function estArchivee(acteur: Pick<Acteur, 'maintenant'>, pub: PublicationDroits, relations: Relations): boolean {
  const visees = relations.cohortes.get(pub.id) ?? [];
  if (visees.length === 0 || pub.espace || (relations.classes.get(pub.id) ?? []).length > 0) return false;
  const aujourdhui = acteur.maintenant.slice(0, 10);
  return visees.every((k) => (relations.finDe?.get(k) ?? '9999-12-31') < aujourdhui);
}

/**
 * **Publiée aux élèves** (0.02.7) : parue, non retirée, adressée à une
 * classe ou à une cohorte. Ni brouillon, ni espace entre professeurs, ni
 * publication qui ne vise que des personnes nommées. C'est ce que lit la
 * direction, et ce que `sisadmin` lit et corrige (`FOUNDATIONS.md`, décision 8).
 */
export function publieeAuxEleves(pub: PublicationDroits, relations: Relations): boolean {
  if (!pub.publieeLe || pub.retireeLe) return false;
  return adresseeAuxEleves(pub.espace, (relations.classes.get(pub.id) ?? []).length, (relations.cohortes.get(pub.id) ?? []).length);
}

/**
 * **Ouverte à la direction** (0.20.7) : publiée aux élèves, et que l'auteur
 * ne lui a pas fermée. Ce que lit la direction ; ce que l'administrateur lit
 * et corrige — il voit ce qu'elle voit (`FOUNDATIONS.md`, décision 8).
 */
export const ouverteALaDirection = (pub: PublicationDroits, relations: Relations): boolean =>
  pub.directionAccede && publieeAuxEleves(pub, relations);

/** **Peut-il la modifier ?** L'auteur, un collègue désigné, un membre de l'espace ; l'administration, ce qui lui est ouvert. */
export function peutEcrire(acteur: Acteur, pub: PublicationDroits, relations: Relations): boolean {
  if (estArchivee(acteur, pub, relations)) return false;
  // `sisadmin` voit pour corriger — ce qui est publié aux élèves et ouvert à la direction (0.02.7, 0.20.7).
  if (acteur.administrer && ouverteALaDirection(pub, relations)) return true;
  if (pub.auteur === acteur.adresse) return true;
  if (pub.espace && acteur.espaces.some((e) => e.id === pub.espace)) return true;
  // L'encadrant d'une cohorte visée, quand elle lui donne `editer`.
  if ((relations.cohortes.get(pub.id) ?? []).some((k) => acteur.cohortes.animees.get(k) === 'editer')) return true;
  return (relations.droits.get(pub.id) ?? []).some((d) => d.adresse === acteur.adresse && d.acces === 'ecriture');
}

/**
 * **Lit-il ses solutions ?** (0194) Quand elle les montre, quiconque la lit ;
 * sinon, qui l'écrit — et son auteur, même archivée. Ni la direction ni un
 * collègue lecteur : ils lisent ce que lisent les élèves.
 */
export function voitLesSolutions(acteur: Acteur, pub: PublicationDroits & { solutions: boolean }, relations: Relations): boolean {
  return pub.solutions || pub.auteur === acteur.adresse || peutEcrire(acteur, pub, relations);
}

/** **Peut-il la lire ?** Ce qui s'écrit se lit ; une publication visible se lit par sa portée. */
export function peutLire(acteur: Acteur, pub: PublicationDroits, relations: Relations): boolean {
  if (peutEcrire(acteur, pub, relations)) return true;
  if (!pub.publieeLe || pub.retireeLe) return false;
  // La direction lit ce qui est publié aux élèves — jamais les espaces entre professeurs (C3, 0.02.7),
  // ni ce que l'auteur lui a fermé (0.20.7).
  if (acteur.tout && ouverteALaDirection(pub, relations)) return true;
  if ((relations.droits.get(pub.id) ?? []).some((d) => d.adresse === acteur.adresse)) return true;
  if ((relations.cohortes.get(pub.id) ?? []).some((k) => acteur.cohortes.membre.has(k) || acteur.cohortes.animees.has(k))) return true;
  const visees = new Set(relations.classes.get(pub.id) ?? []);
  return acteur.cours.some((c) => c.matiereId === pub.matiereId && c.annee === pub.annee && visees.has(c.classeId));
}

