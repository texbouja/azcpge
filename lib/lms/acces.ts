import type { NextRequest } from 'next/server';
import { inArray } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type * as schema from '@/db/schema';
import { baseSis } from '@/db/client';
import { lmsDroits, lmsPublicationsClasses } from '@/db/schema';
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
import { dossierRacine, type Contexte } from '@/lib/lms/publications';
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
}

export async function acteurDe(request: NextRequest, garde: Garde): Promise<Acteur | null> {
  const creds = await getStalwartCredentials(request);
  if (!creds) return null;

  const base = baseSis();
  const { fuseau } = await lireLaConfiguration(base);
  const now = new Date();
  const anneeCourante = anneeScolaire(jourDuCentre(now, fuseau));
  const tout = !!garde.session.ecrans.lms?.consulter_tout;
  const publier = garde.peut('lms', 'publier');

  let cours: Cours[] = [];
  let enseignes: Cours[] = [];
  if (tout) {
    cours = await tousLesCours(base);
  } else {
    const personneId = await personneParAdresse(base, garde.adresse);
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
    origine: origineDe(request)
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
}

export interface Relations {
  classes: Map<string, string[]>;
  droits: Map<string, Array<{ adresse: string; acces: string }>>;
}

/** Les classes visées et les droits accordés de quelques publications. */
export async function relationsDe(base: Base, ids: string[]): Promise<Relations> {
  const classes = new Map<string, string[]>();
  const droits = new Map<string, Array<{ adresse: string; acces: string }>>();
  if (ids.length === 0) return { classes, droits };
  const [lc, ld] = await Promise.all([
    base.select().from(lmsPublicationsClasses).where(inArray(lmsPublicationsClasses.publicationId, ids)),
    base.select().from(lmsDroits).where(inArray(lmsDroits.publicationId, ids))
  ]);
  for (const c of lc) classes.set(c.publicationId, [...(classes.get(c.publicationId) ?? []), c.classeId]);
  for (const d of ld) droits.set(d.publicationId, [...(droits.get(d.publicationId) ?? []), { adresse: d.adresse, acces: d.acces }]);
  return { classes, droits };
}

/** **Peut-il la modifier ?** L'auteur, un collègue désigné, un membre de l'espace, l'administration. */
export function peutEcrire(acteur: Acteur, pub: PublicationDroits, relations: Relations): boolean {
  if (acteur.administrer) return true;
  if (pub.auteur === acteur.adresse) return true;
  if (pub.espace && acteur.espaces.some((e) => e.id === pub.espace)) return true;
  return (relations.droits.get(pub.id) ?? []).some((d) => d.adresse === acteur.adresse && d.acces === 'ecriture');
}

/** **Peut-il la lire ?** Ce qui s'écrit se lit ; une publication visible se lit par sa portée. */
export function peutLire(acteur: Acteur, pub: PublicationDroits, relations: Relations): boolean {
  if (peutEcrire(acteur, pub, relations)) return true;
  if (!pub.publieeLe || pub.retireeLe) return false;
  if (acteur.tout) return true;
  if ((relations.droits.get(pub.id) ?? []).some((d) => d.adresse === acteur.adresse)) return true;
  const visees = new Set(relations.classes.get(pub.id) ?? []);
  return acteur.cours.some((c) => c.matiereId === pub.matiereId && c.annee === pub.annee && visees.has(c.classeId));
}

