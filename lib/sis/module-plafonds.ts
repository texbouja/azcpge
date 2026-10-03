import { and, desc, eq, gt, inArray, sql } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { parametres, personnes, quotasMesures, quotasPersonnels, traces } from '@/db/schema';
import { heureMuraleDuCentre } from '@/lib/sis/horloge';
import {
  CLE_PLAFOND_ELEVE,
  CLE_PLAFOND_ENSEIGNANT,
  CLE_QUOTA_ELEVE,
  CLE_QUOTA_ENSEIGNANT,
  lirePlafondsDeStalwart,
  lireQuotasDuSocle,
  plafondDe
} from '@/lib/sis/plafonds';

type Base = ReturnType<typeof baseSis>;

/**
 * **Le module des plafonds** (chantier 0.10.4, lot 5), dans la console
 * d'administration, à l'administrateur applicatif seul : les plafonds par
 * statut, le plafond propre à une personne, qui approche, qui a été refusé.
 */
export const STATUTS = ['eleve', 'enseignant'] as const;
export type StatutAPlafond = (typeof STATUTS)[number];

/** Le seuil où la jauge passe à l'orange (lot 4), et où le module montre la personne. */
export const SEUIL = 0.8;

const MAX = 1024 ** 4;

/** Une valeur en octets, entière, de 1 octet à 1 Tio ; nul si vide ; `false` si invalide. Pur. */
export function lireDesOctets(v: unknown): number | null | false {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isSafeInteger(n) && n > 0 && n <= MAX ? n : false;
}

/**
 * Un quota et un plafond qui se tiennent : le plafond de Stalwart compte le
 * courrier en plus des fichiers, il ne peut être plus bas que le quota. Pur.
 */
export function couple(quota: number | null, plafond: number | null): 'plafond_sous_quota' | null {
  return quota !== null && plafond !== null && plafond < quota ? 'plafond_sous_quota' : null;
}

export interface Personne {
  adresse: string;
  nom: string;
  statut: string | null;
}

export interface Module {
  parStatut: Record<StatutAPlafond, { quota: number | null; plafond: number | null }>;
  propres: Array<Personne & { quota: number | null; plafond: number | null; posePar: string; poseLe: string }>;
  approchent: Array<Personne & { utilise: number; quota: number; mesureeLe: string }>;
  refus: Array<Personne & { quand: string; porte: string; detail: string }>;
}

async function lesPersonnes(base: Base, adresses: string[]): Promise<Map<string, Personne>> {
  if (!adresses.length) return new Map();
  const l = await base.select({ email: personnes.email, prenom: personnes.prenom, nom: personnes.nom, statut: personnes.statut }).from(personnes).where(inArray(personnes.email, adresses));
  return new Map(l.map((p) => [p.email, { adresse: p.email, nom: `${p.prenom} ${p.nom}`, statut: p.statut }]));
}

export async function lireLeModule(base: Base, fuseau: string): Promise<Module> {
  const heure = (d: Date) => heureMuraleDuCentre(d, fuseau).replace('T', ' ');
  const [quotas, plafonds, propres, mesures, refus] = await Promise.all([
    lireQuotasDuSocle(base),
    lirePlafondsDeStalwart(base),
    base.select().from(quotasPersonnels),
    base.select().from(quotasMesures),
    base
      .select({ sujet: traces.sujetId, quand: traces.quand, porte: traces.objetId, detail: traces.detail })
      .from(traces)
      .where(and(eq(traces.objet, 'quota'), eq(traces.genre, 'refus'), gt(traces.quand, sql`now() - interval '30 days'`)))
      .orderBy(desc(traces.quand))
      .limit(100)
  ]);
  const adresses = [...new Set([...propres.map((p) => p.adresse), ...mesures.map((m) => m.adresse), ...refus.map((r) => r.sujet ?? '')])].filter(Boolean);
  const qui = await lesPersonnes(base, adresses);
  const nomme = (adresse: string): Personne => qui.get(adresse) ?? { adresse, nom: adresse, statut: null };
  const propreDe = new Map(propres.map((p) => [p.adresse, p]));

  const approchent = mesures
    .map((m) => {
      const p = nomme(m.adresse);
      const quota = propreDe.get(m.adresse)?.quota ?? plafondDe(p.statut, quotas);
      return { ...p, utilise: m.files + m.lms, quota: quota ?? 0, mesureeLe: heure(m.mesureeLe) };
    })
    .filter((m) => m.quota > 0 && m.utilise >= SEUIL * m.quota)
    .sort((a, b) => b.utilise / b.quota - a.utilise / a.quota);

  return {
    parStatut: {
      eleve: { quota: quotas.eleve, plafond: plafonds.eleve },
      enseignant: { quota: quotas.enseignant, plafond: plafonds.enseignant }
    },
    propres: propres
      .map((p) => ({ ...nomme(p.adresse), quota: p.quota, plafond: p.plafond, posePar: p.posePar, poseLe: heure(p.poseLe) }))
      .sort((a, b) => a.nom.localeCompare(b.nom, 'fr')),
    approchent,
    refus: refus.map((r) => ({ ...nomme(r.sujet ?? ''), quand: heure(r.quand), porte: r.porte ?? '', detail: r.detail ?? '' }))
  };
}

/** Pose les plafonds d'un statut. */
export async function poserLesPlafondsDuStatut(base: Base, statut: StatutAPlafond, quota: number, plafond: number, par: string): Promise<void> {
  const cles = statut === 'eleve' ? [CLE_QUOTA_ELEVE, CLE_PLAFOND_ELEVE] : [CLE_QUOTA_ENSEIGNANT, CLE_PLAFOND_ENSEIGNANT];
  await base.transaction(async (tx) => {
    for (const [cle, valeur] of [[cles[0], quota], [cles[1], plafond]] as const) {
      await tx
        .insert(parametres)
        .values({ cle, valeur: String(valeur), modifiePar: par })
        .onConflictDoUpdate({ target: parametres.cle, set: { valeur: String(valeur), modifiePar: par, modifieLe: new Date() } });
    }
  });
}

/** Pose, change ou retire (les deux valeurs vides) le plafond propre d'une personne. */
export async function poserLePlafondPropre(base: Base, adresse: string, quota: number | null, plafond: number | null, par: string): Promise<void> {
  const a = adresse.trim().toLowerCase();
  if (quota === null && plafond === null) {
    await base.delete(quotasPersonnels).where(eq(quotasPersonnels.adresse, a));
    return;
  }
  const valeurs = { quota, plafond, posePar: par, poseLe: new Date() };
  await base.insert(quotasPersonnels).values({ adresse: a, ...valeurs }).onConflictDoUpdate({ target: quotasPersonnels.adresse, set: valeurs });
}
