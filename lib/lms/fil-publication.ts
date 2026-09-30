import { inArray } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type * as schema from '@/db/schema';
import { cohortes } from '@/db/schema';
import { hrefDeLEspace, hrefDuCours } from '@/lib/lms/barre';
import { estArchivee, peutLire, type Acteur, type PublicationDroits, type Relations } from '@/lib/lms/acces';

type Base = PostgresJsDatabase<typeof schema>;

/**
 * **La discussion d'une publication** (chantier 0.23, lot 2) — qui la lit,
 * qui y écrit, qui la modère. Tout se déduit de la publication (plan § 2) :
 * le fil ne montre à personne ce que la publication lui cache.
 *
 * - **lire** : qui lit la publication ;
 * - **écrire** : qui la lit, élèves compris — par sa classe, un espace, un
 *   droit désigné, ou en étant l'auteur ; **par une activité, selon le droit
 *   qu'elle donne** : `commenter` ou `editer` écrit, `lire` lit seulement
 *   (0.20.1 : « commenter (à venir) » ; Sadik, 30 sept.). Jamais qui ne la
 *   lit qu'au titre de `consulter_tout` (le superStaff, l'administration
 *   applicative : des spectateurs), ni sur une archive, qui se lit seulement ;
 * - **modérer** : l'auteur de la publication, ou le créateur d'une activité
 *   qu'elle vise — lui seul (Sadik, 30 sept.) ; un animateur n'en est pas.
 */
export interface DroitsSurLeFil {
  lire: boolean;
  ecrire: boolean;
  moderer: boolean;
}

/** Ce que les activités visées disent : leur créateur, et le droit de leurs membres et animateurs. */
export interface Activites {
  createurs: Set<string>;
  droits: Map<string, { membres: string; animateurs: string }>;
}

const COMMENTE = new Set(['commenter', 'editer']);

export function droitsSurLeFil(acteur: Acteur, pub: PublicationDroits, relations: Relations, activites: Activites): DroitsSurLeFil {
  const lire = peutLire(acteur, pub, relations);
  if (!lire) return { lire, ecrire: false, moderer: false };
  const moderer = pub.auteur === acteur.adresse || activites.createurs.has(acteur.adresse);
  if (acteur.tout || estArchivee(acteur, pub, relations)) return { lire, ecrire: false, moderer };
  // Lue autrement que par une activité : la classe, l'espace, un droit, l'auteur.
  const horsActivites = peutLire(acteur, pub, { ...relations, cohortes: new Map() });
  const parUneActivite = (relations.cohortes.get(pub.id) ?? []).some((k) => {
    const d = activites.droits.get(k);
    if (!d) return false;
    return (acteur.cohortes.membre.has(k) && COMMENTE.has(d.membres)) || (acteur.cohortes.animees.has(k) && COMMENTE.has(d.animateurs));
  });
  return { lire, ecrire: horsActivites || parUneActivite || activites.createurs.has(acteur.adresse), moderer };
}

/** Les activités qu'une publication vise : créateurs et droits. */
export async function activitesVisees(base: Base, relations: Relations, publicationId: string): Promise<Activites> {
  const ids = relations.cohortes.get(publicationId) ?? [];
  if (!ids.length) return { createurs: new Set(), droits: new Map() };
  const lignes = await base
    .select({ id: cohortes.id, origine: cohortes.origine, creePar: cohortes.creePar, membres: cohortes.droitMembres, animateurs: cohortes.droitAnimateurs })
    .from(cohortes)
    .where(inArray(cohortes.id, ids));
  return {
    // Seule l'activité d'un professeur donne un créateur qui modère : celui
    // d'une cohorte officielle est la direction, spectatrice dans le LMS.
    createurs: new Set(lignes.filter((l) => l.origine === 'professeur').map((l) => l.creePar)),
    droits: new Map(lignes.map((l) => [l.id, { membres: l.membres, animateurs: l.animateurs }]))
  };
}

/**
 * **Le lien de la publication**, pour l'avis : son espace, sa première
 * activité, ou son premier cours — l'endroit d'où l'auteur l'a publiée.
 */
export function lienDeLaPublication(origine: string, pub: PublicationDroits, relations: Relations): string {
  const classe = (relations.classes.get(pub.id) ?? [])[0];
  const activite = (relations.cohortes.get(pub.id) ?? [])[0];
  const base = pub.espace
    ? hrefDeLEspace(pub.espace)
    : activite
      ? `/lms/activite/${activite}`
      : classe
        ? hrefDuCours({ classeId: classe, matiereId: pub.matiereId })
        : '/lms';
  return `${origine}${base}/p/${pub.id}`;
}
