import { and, asc, eq, inArray } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type * as schema from '@/db/schema';
import { fils, filsAvis, filsMessages, personnes, type FormeDeFil, type NatureDeFil } from '@/db/schema';
import { heureMuraleDuCentre } from '@/lib/sis/horloge';
import { nomAffiche } from '@/lib/sis/noms';
import { avisDu, extrait, peutCorriger, peutMasquer, texteMontre, type MessageDeFil } from './regles';

type Base = PostgresJsDatabase<typeof schema>;

/**
 * **Les fils en base** (chantier 0.23, lot 1) — ouvrir, lire, écrire,
 * corriger, masquer, clore. Aucun droit ne se décide ici : la route de
 * l'objet a déjà dit qui lit, qui écrit et qui modère.
 */

export interface Fil {
  id: string;
  nature: NatureDeFil;
  objetId: string;
  forme: FormeDeFil;
  eleveId: string | null;
  etat: 'ouverte' | 'close' | null;
  creeLe: Date;
  closeLe: Date | null;
  closePar: string | null;
}

/** La discussion d'un objet, ou la réclamation ouverte d'un élève sur lui. */
export async function leFil(base: Base, nature: NatureDeFil, objetId: string, forme: FormeDeFil, eleveId?: string): Promise<Fil | null> {
  const conditions = [eq(fils.nature, nature), eq(fils.objetId, objetId), eq(fils.forme, forme)];
  if (forme === 'reclamation') conditions.push(eq(fils.eleveId, eleveId ?? ''), eq(fils.etat, 'ouverte'));
  const [fil] = await base.select().from(fils).where(and(...conditions)).limit(1);
  return (fil as Fil | undefined) ?? null;
}

export async function leFilParId(base: Base, id: string): Promise<Fil | null> {
  const [fil] = await base.select().from(fils).where(eq(fils.id, id)).limit(1);
  return (fil as Fil | undefined) ?? null;
}

/**
 * **Ouvre le fil, ou rend celui qui l'est** — deux premiers messages
 * simultanés n'en ouvrent qu'un : l'index unique tranche, et le perdant relit.
 */
export async function ouvrirLeFil(base: Base, nature: NatureDeFil, objetId: string, forme: FormeDeFil, eleveId?: string): Promise<Fil> {
  const existant = await leFil(base, nature, objetId, forme, eleveId);
  if (existant) return existant;
  await base
    .insert(fils)
    .values({
      id: crypto.randomUUID(),
      nature,
      objetId,
      forme,
      eleveId: forme === 'reclamation' ? (eleveId ?? null) : null,
      etat: forme === 'reclamation' ? 'ouverte' : null
    })
    .onConflictDoNothing();
  const fil = await leFil(base, nature, objetId, forme, eleveId);
  if (!fil) throw new Error('fil introuvable après son ouverture');
  return fil;
}

async function messagesBruts(base: Base, filId: string): Promise<MessageDeFil[]> {
  return base
    .select({
      id: filsMessages.id,
      auteur: filsMessages.auteur,
      texte: filsMessages.texte,
      ecritLe: filsMessages.ecritLe,
      corrigeLe: filsMessages.corrigeLe,
      masqueLe: filsMessages.masqueLe,
      reponseA: filsMessages.reponseA
    })
    .from(filsMessages)
    .where(eq(filsMessages.filId, filId))
    .orderBy(asc(filsMessages.ecritLe), asc(filsMessages.id));
}

/** Un message tel que l'écran le reçoit : heures murales du centre, droits de qui lit. */
export interface MessageMontre {
  id: string;
  auteur: string;
  nom: string;
  texte: string;
  ecritLe: string;
  corrige: boolean;
  masque: boolean;
  corriger: boolean;
  masquer: boolean;
  /** Le message auquel il répond (0.23.1) : de quoi composer le rappel. */
  reponse: { id: string; nom: string; extrait: string; masque: boolean } | null;
}

/** Le nom de chaque adresse, lu dans l'annuaire ; l'adresse, faute de mieux. */
async function nomsDes(base: Base, adresses: string[]): Promise<Map<string, string>> {
  if (!adresses.length) return new Map();
  const lignes = await base.select({ email: personnes.email, prenom: personnes.prenom, nom: personnes.nom }).from(personnes).where(inArray(personnes.email, adresses));
  return new Map(lignes.map((l) => [l.email, nomAffiche(l.prenom, l.nom)]));
}

export async function lesMessages(
  base: Base,
  filId: string | null,
  lecteur: { qui: string; moderateur: boolean; ecrire: boolean },
  fuseau: string
): Promise<MessageMontre[]> {
  if (!filId) return [];
  const messages = await messagesBruts(base, filId);
  const noms = await nomsDes(base, [...new Set(messages.map((m) => m.auteur))]);
  const parId = new Map(messages.map((m) => [m.id, m]));
  const rappel = (id: string | null | undefined) => {
    const cite = id ? parId.get(id) : undefined;
    if (!cite) return null;
    return { id: cite.id, nom: noms.get(cite.auteur) ?? cite.auteur, extrait: cite.masqueLe ? '' : extrait(cite.texte), masque: cite.masqueLe !== null };
  };
  return messages.map((m) => ({
    id: m.id,
    auteur: m.auteur,
    nom: noms.get(m.auteur) ?? m.auteur,
    texte: texteMontre(m),
    ecritLe: heureMuraleDuCentre(m.ecritLe, fuseau),
    corrige: m.corrigeLe !== null,
    masque: m.masqueLe !== null,
    corriger: lecteur.ecrire && peutCorriger(m, messages, lecteur.qui),
    masquer: peutMasquer(m, lecteur.qui, lecteur.moderateur),
    reponse: rappel(m.reponseA)
  }));
}

/**
 * Écrit un message. L'heure est prise ici, pas au `now()` de la base : `now()`
 * est l'heure de la transaction, et deux messages d'une même transaction
 * n'auraient pas d'ordre — « après lui » n'aurait plus de sens.
 */
export async function ecrire(base: Base, filId: string, auteur: string, texte: string, reponseA?: unknown): Promise<{ id: string; reponduA: string | null }> {
  const id = crypto.randomUUID();
  // On répond à un message visible du même fil ; sinon, la réponse est un message comme un autre.
  const vise = typeof reponseA === 'string' && reponseA ? (await messagesBruts(base, filId)).find((m) => m.id === reponseA && !m.masqueLe) : undefined;
  await base.insert(filsMessages).values({ id, filId, auteur, texte, ecritLe: new Date(), reponseA: vise?.id ?? null });
  return { id, reponduA: vise?.auteur ?? null };
}

export type ResultatDeGeste = 'fait' | 'introuvable' | 'refuse';

/** Corrige un message : son auteur, tant que personne n'a écrit après lui. */
export async function corriger(base: Base, filId: string, messageId: string, qui: string, texte: string): Promise<ResultatDeGeste> {
  const messages = await messagesBruts(base, filId);
  const message = messages.find((m) => m.id === messageId);
  if (!message) return 'introuvable';
  if (!peutCorriger(message, messages, qui)) return 'refuse';
  await base.update(filsMessages).set({ texte, corrigeLe: new Date() }).where(eq(filsMessages.id, messageId));
  return 'fait';
}

/** Masque un message : son auteur, ou qui modère. Le texte reste en base. */
export async function masquer(base: Base, filId: string, messageId: string, qui: string, moderateur: boolean): Promise<ResultatDeGeste> {
  const messages = await messagesBruts(base, filId);
  const message = messages.find((m) => m.id === messageId);
  if (!message) return 'introuvable';
  if (!peutMasquer(message, qui, moderateur)) return 'refuse';
  await base.update(filsMessages).set({ masqueLe: new Date(), masquePar: qui }).where(eq(filsMessages.id, messageId));
  return 'fait';
}

/** Clôt une réclamation ouverte. Close, elle ne se rouvre pas (plan § 5). */
export async function clore(base: Base, filId: string, qui: string): Promise<ResultatDeGeste> {
  const fil = await leFilParId(base, filId);
  if (!fil || fil.forme !== 'reclamation') return 'introuvable';
  if (fil.etat !== 'ouverte') return 'refuse';
  await base.update(fils).set({ etat: 'close', closeLe: new Date(), closePar: qui }).where(eq(fils.id, filId));
  return 'fait';
}

/**
 * **Les destinataires à aviser maintenant**, parmi ceux qu'on voudrait — un
 * avis par fil et par destinataire et par heure (plan § 6). Ceux qu'on rend
 * sont marqués avisés : l'appelant envoie.
 */
export async function aAviser(base: Base, filId: string, voulus: string[], maintenant = new Date()): Promise<string[]> {
  const uniques = [...new Set(voulus)].filter(Boolean);
  if (!uniques.length) return [];
  const derniers = await base
    .select()
    .from(filsAvis)
    .where(and(eq(filsAvis.filId, filId), inArray(filsAvis.destinataire, uniques)));
  const dernier = new Map(derniers.map((d) => [d.destinataire, d.envoyeLe]));
  const retenus = uniques.filter((d) => avisDu(dernier.get(d) ?? null, maintenant));
  if (retenus.length) {
    await base
      .insert(filsAvis)
      .values(retenus.map((destinataire) => ({ filId, destinataire, envoyeLe: maintenant })))
      .onConflictDoUpdate({ target: [filsAvis.filId, filsAvis.destinataire], set: { envoyeLe: maintenant } });
  }
  return retenus;
}
