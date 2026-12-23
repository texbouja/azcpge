/**
 * **Un DS d'espace commun, ajouté** (chantier 0.99, lot 8) — à sa création,
 * ou quand il devient DS :
 *
 * - son dossier `Copies` se pose dans celui de la publication, au compte
 *   `lms`, par le compte des tâches ;
 * - un avis part, du compte des tâches, aux adresses du paramètre
 *   `avis_des_devoirs` : la collecte et la correction se lancent sur
 *   demande, depuis la machine (Sadik, 23 déc.). Un seul par publication.
 *
 * Rien ici ne retient la publication : un échec se consigne, et le premier
 * dépôt pose le dossier de toute façon (`deposer`).
 */
import { and, eq } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type * as schema from '@/db/schema';
import { lmsPublications, parametres, personnes, traces } from '@/db/schema';
import { DOSSIER_DES_COPIES } from '@/lib/lms/copies-corrigees';
import { dossierEnfant, sousArbre } from '@/lib/lms/fichiers';
import { dossierRacine } from '@/lib/lms/publications';
import { CATEGORIE_DS } from '@/lib/lms/releve-des-copies';
import { droitsDesTaches } from '@/lib/mur/droits-des-taches';
import { urlDuSocle } from '@/lib/identite/mode';
import { expedierCourrier } from '@/lib/sis/courrier';
import { tracer } from '@/lib/sis/trace';
import { logger } from '@/lib/logger';

type Base = PostgresJsDatabase<typeof schema>;

export const CLE_AVIS_DES_DEVOIRS = 'avis_des_devoirs';

/** Une publication reçoit des copies : un DS, dans un espace commun, au compte `lms`. */
export const recoitDesCopies = (pub: { espace: string | null; categorieId: string; compte: string | null }) =>
  !!pub.espace && pub.categorieId === CATEGORIE_DS && !pub.compte;

/** Des adresses, une par virgule ou par ligne : en minuscules, sans doublon. `null` si l'une n'en est pas une. Pur. */
export function lireLesAdresses(brut: unknown): string[] | null {
  if (typeof brut !== 'string') return null;
  const adresses = [...new Set(brut.split(/[\s,;]+/).map((a) => a.trim().toLowerCase()).filter(Boolean))];
  return adresses.every((a) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(a)) ? adresses : null;
}

export async function lireLesAvis(base: Base): Promise<string[]> {
  const [p] = await base.select({ valeur: parametres.valeur }).from(parametres).where(eq(parametres.cle, CLE_AVIS_DES_DEVOIRS)).limit(1);
  return lireLesAdresses(p?.valeur ?? '') ?? [];
}

export async function poserLesAvis(base: Base, adresses: string[], par: string): Promise<void> {
  const valeur = adresses.join(',');
  await base
    .insert(parametres)
    .values({ cle: CLE_AVIS_DES_DEVOIRS, valeur, modifiePar: par })
    .onConflictDoUpdate({ target: parametres.cle, set: { valeur, modifiePar: par, modifieLe: new Date() } });
}

/** L'avis : des données, pas de récit. Pur. */
export function avisDuDevoir(p: { id: string; titre: string; espace: string; auteur: string }, lien: string) {
  return {
    sujet: `Nouveau DS — ${p.titre} · ${p.espace}`,
    corps: [p.titre, `Espace : ${p.espace}`, `Auteur : ${p.auteur}`, `Publication : ${p.id}`, lien].join('\n')
  };
}

export async function preparerLesCopies(base: Base, publicationId: string): Promise<void> {
  const [pub] = await base.select().from(lmsPublications).where(eq(lmsPublications.id, publicationId)).limit(1);
  if (!pub?.dossier || !recoitDesCopies(pub)) return;
  const ecrire = await droitsDesTaches('lms:copies');
  if (!ecrire) return;

  try {
    const lmsId = await dossierRacine(base, 'compte');
    if (lmsId) await dossierEnfant(ecrire, lmsId, await sousArbre(ecrire, lmsId, pub.dossier), pub.dossier, DOSSIER_DES_COPIES);
  } catch (error) {
    logger.error('DS : le dossier des copies ne se pose pas', { error: error instanceof Error ? error.message : 'inconnu' });
  }

  try {
    const adresses = await lireLesAvis(base);
    if (!adresses.length) return;
    const [deja] = await base.select({ id: traces.id }).from(traces).where(and(eq(traces.objet, 'devoir_avis'), eq(traces.objetId, pub.id))).limit(1);
    if (deja) return;
    const [auteur] = await base.select({ prenom: personnes.prenom, nom: personnes.nom }).from(personnes).where(eq(personnes.email, pub.auteur)).limit(1);
    const [destinataire, ...copiesCachees] = adresses;
    const lien = `${urlDuSocle()}/lms/espace/${pub.espace}/p/${pub.id}`;
    const avis = avisDuDevoir({ id: pub.id, titre: pub.titre, espace: pub.espace!, auteur: auteur ? `${auteur.prenom} ${auteur.nom}` : pub.auteur }, lien);
    await expedierCourrier(ecrire, { destinataire, copiesCachees, ...avis, lien });
    await tracer({ sujet: pub.auteur, role: 'service', genre: 'ecriture', objet: 'devoir_avis', objetId: pub.id, detail: adresses.join(',') });
  } catch (error) {
    logger.error('DS : l’avis du devoir n’est pas parti', { error: error instanceof Error ? error.message : 'inconnu' });
  }
}
