import { and, eq, inArray, like } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { classes, cohortesMembres, inscriptions, notifications, personnes } from '@/db/schema';
import { filiereDuNiveau } from '@/lib/sis/conseil';
import { notifier, type Notification } from '@/lib/notifications/envoi';
import { logger } from '@/lib/logger';

/**
 * **Les élèves, notifiés de ce qui est publié pour eux** (chantier 0.04.8) —
 * Sadik, 31 oct. 2026 : « Chaque nouvelle publication de contenu, dans LMS
 * ou dans le Mur, doit notifier les élèves qui sont dans la liste de ses
 * cibles. Les autres membres en dehors des élèves ne sont pas concernés : un
 * prof de français peut être agacé par des publications sur les maths. »
 *
 * Un élève : une fiche au statut `eleve`. Les animateurs d'une activité, les
 * professeurs nommés dans un public, l'administration n'en sont pas.
 *
 * Le lien porte `depuis=avis` : l'audimat distingue ainsi une arrivée par la
 * notification d'une navigation ordinaire.
 */

type Base = ReturnType<typeof baseSis>;

/** Les élèves d'un public : inscrits dans ses classes, membres de ses cohortes, ou nommés. */
export async function elevesDuPublic(base: Base, pub: { classes?: string[]; cohortes?: string[]; personnes?: string[] }): Promise<string[]> {
  const { classes: c = [], cohortes: k = [], personnes: p = [] } = pub;
  const [parClasse, parCohorte, parNom] = await Promise.all([
    c.length
      ? base
          .select({ email: personnes.email })
          .from(inscriptions)
          .innerJoin(personnes, eq(personnes.id, inscriptions.personneId))
          .where(and(inArray(inscriptions.classeId, c), eq(personnes.statut, 'eleve')))
      : [],
    k.length
      ? base
          .select({ email: personnes.email })
          .from(cohortesMembres)
          .innerJoin(personnes, eq(personnes.id, cohortesMembres.personneId))
          .where(and(inArray(cohortesMembres.cohorteId, k), eq(personnes.statut, 'eleve')))
      : [],
    p.length ? base.select({ email: personnes.email }).from(personnes).where(and(inArray(personnes.id, p), eq(personnes.statut, 'eleve'))) : []
  ]);
  return [...new Set([...parClasse, ...parCohorte, ...parNom].flatMap((l) => (l.email ? [l.email.toLowerCase()] : [])))];
}

/**
 * Les élèves de l'année dont la classe répond à un public de filières et
 * d'années du cycle (un article, un sujet de concours) ; vides : tous.
 */
export async function elevesDesFilieres(base: Base, annee: string, pub: { filieres: string[]; annees: number[] }): Promise<string[]> {
  const lignes = await base.select({ id: classes.id, niveau: classes.niveau, cycle: classes.anneeDeCycle }).from(classes).where(eq(classes.annee, annee));
  const retenues = lignes
    .filter((c) => (!pub.filieres.length || pub.filieres.includes(filiereDuNiveau(c.niveau) ?? '')) && (!pub.annees.length || (c.cycle !== null && pub.annees.includes(c.cycle))))
    .map((c) => c.id);
  if (!retenues.length) return [];
  const eleves = await base
    .select({ email: personnes.email })
    .from(inscriptions)
    .innerJoin(personnes, eq(personnes.id, inscriptions.personneId))
    .where(and(inArray(inscriptions.classeId, retenues), eq(inscriptions.annee, annee), eq(personnes.statut, 'eleve')));
  return [...new Set(eleves.flatMap((l) => (l.email ? [l.email.toLowerCase()] : [])))];
}

/** Le lien d'un avis, marqué pour l'audimat. Pur. */
export const lienDAvis = (chemin: string): string => `${chemin}${chemin.includes('?') ? '&' : '?'}depuis=avis`;

/**
 * Ce sujet — ou, terminé par `:`, tout sujet qui commence ainsi — a-t-il déjà
 * été notifié ? Une publication rendue visible de nouveau ne sonne pas deux
 * fois.
 */
export async function dejaNotifie(sujet: string): Promise<boolean> {
  const [l] = await baseSis()
    .select({ id: notifications.id })
    .from(notifications)
    .where(sujet.endsWith(':') ? like(notifications.sujet, `${sujet.replace(/[\\%_]/g, '\\$&')}%`) : eq(notifications.sujet, sujet))
    .limit(1);
  return !!l;
}

/**
 * **Notifier des élèves** : jamais l'auteur, jamais deux fois le même sujet
 * (`une fois`), et un échec ne défait jamais la publication.
 */
export async function notifierLesEleves(
  adresses: string[],
  notification: Notification,
  sujet: string,
  { auteur, uneFois = true }: { auteur?: string; uneFois?: boolean } = {}
): Promise<number> {
  try {
    const cibles = adresses.filter((a) => a !== auteur?.toLowerCase());
    if (!cibles.length) return 0;
    if (uneFois && (await dejaNotifie(sujet))) return 0;
    await notifier(cibles, { ...notification, ...(notification.lien ? { lien: lienDAvis(notification.lien) } : {}) }, sujet);
    return cibles.length;
  } catch (error) {
    logger.warn('Notifications : les élèves n’ont pas été notifiés', { sujet, error: error instanceof Error ? error.message : 'inconnu' });
    return 0;
  }
}
