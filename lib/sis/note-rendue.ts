/**
 * **La note rendue** (chantier 0.04.4).
 *
 * L'élève ne lit la note d'un DS qu'une fois l'épreuve **rendue** par la
 * scolarité ; ensuite, elle ne change plus sans un motif écrit pour lui
 * (Sadik, 3 et 4 oct.). Quatre chemins changent une note rendue — la case,
 * **Enregistrer**, la fourchette, une rectification acceptée — et tous
 * passent par ici, pour que la règle ne s'écrive qu'une fois.
 *
 * La note sur 20 se calcule sur l'épreuve entière (0.04, règle 4) : changer
 * la fourchette déplace la note de tous. C'est une correction **de
 * l'épreuve**, sans élève, dont chaque élève lit le même motif.
 */
import { and, eq, inArray } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { inscriptions, notesCorrections, personnes } from '@/db/schema';
import { expedierCourrier } from '@/lib/sis/courrier';
import { urlDuSocle } from '@/lib/identite/mode';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';
import { logger } from '@/lib/logger';

type Base = ReturnType<typeof baseSis>;
type BaseOuTx = Base | Parameters<Parameters<Base['transaction']>[0]>[0];

/** Une copie, telle qu'elle s'écrit : la note brute, ou absent. */
export interface EtatDeCopie {
  valeur: string | number | null;
  absent: boolean;
  /** La note sur 20 fixée à la main (0.13.7) : la changer déplace la note de l'élève. */
  sur20Fixee?: string | number | null;
}

export interface CopieChangee {
  personneId: string;
  avant: EtatDeCopie | null;
  apres: EtatDeCopie | null;
}

/** Le plus long motif admis — un paragraphe, pas une lettre. */
const MOTIF_MAX = 1000;

const valeurDe = (e: EtatDeCopie | null) => (e === null || e.absent || e.valeur === null ? null : Number(e.valeur));

// Une note décidée sur un absent (0.13.8) compte comme toute note fixée.
const fixeeDe = (e: EtatDeCopie) => (e.sur20Fixee === null || e.sur20Fixee === undefined ? null : Number(e.sur20Fixee));

/** Vrai quand la copie n'a pas bougé : même absence, même valeur, même note sur 20 fixée. */
export function memeCopie(a: EtatDeCopie | null, b: EtatDeCopie | null): boolean {
  if (a === null || b === null) return a === b;
  return a.absent === b.absent && valeurDe(a) === valeurDe(b) && fixeeDe(a) === fixeeDe(b);
}

/** Vrai quand la fourchette a bougé — le seul réglage qui déplace une note sur 20. */
export function fourchetteChangee(
  avant: { noteMin20: string | number | null; noteMax20: string | number | null },
  apres: { noteMin20: string | number | null; noteMax20: string | number | null }
): boolean {
  const n = (x: string | number | null) => (x === null || x === '' ? null : Number(x));
  return n(avant.noteMin20) !== n(apres.noteMin20) || n(avant.noteMax20) !== n(apres.noteMax20);
}

/** Le motif du corps, nettoyé ; `null` s'il manque. */
export function motifLu(brut: unknown): string | null {
  if (typeof brut !== 'string') return null;
  const m = brut.trim().slice(0, MOTIF_MAX);
  return m.length ? m : null;
}

/** Le refus nommé, quand une note rendue changerait sans motif. */
export const MOTIF_REQUIS = { error: 'motif_requis', champs: ['motif'] } as const;

/**
 * **Garder ce qui a changé, et pourquoi.** Une ligne par copie changée, et
 * une ligne sans élève quand la fourchette a bougé.
 */
export async function noterLesCorrections(
  tx: BaseOuTx,
  {
    devoirId,
    copies,
    epreuve,
    motif,
    par
  }: { devoirId: string; copies: CopieChangee[]; epreuve: boolean; motif: string; par: string | null }
): Promise<void> {
  const lignes: Array<typeof notesCorrections.$inferInsert> = copies.map((c) => ({
    id: crypto.randomUUID(),
    devoirId,
    personneId: c.personneId,
    avantValeur: c.avant?.absent || c.avant?.valeur == null ? null : String(c.avant.valeur),
    avantAbsent: c.avant?.absent ?? null,
    apresValeur: c.apres?.absent || c.apres?.valeur == null ? null : String(c.apres.valeur),
    apresAbsent: c.apres?.absent ?? null,
    motif,
    par
  }));
  if (epreuve) lignes.push({ id: crypto.randomUUID(), devoirId, personneId: null, avantValeur: null, avantAbsent: null, apresValeur: null, apresAbsent: null, motif, par });
  if (lignes.length) await tx.insert(notesCorrections).values(lignes);
}

/**
 * **Prévenir l'élève** (plan § 6, point 5) : un courrier qui porte le motif,
 * parti du compte de qui corrige. Une correction de l'épreuve va à tous ses
 * élèves, en copie cachée. Un envoi manqué ne défait pas la correction : il
 * se journalise, et la note se lit à l'écran.
 */
export async function prevenirDeLaCorrection(
  base: Base,
  creds: StalwartCredentials | null,
  {
    libelle,
    motif,
    personneIds,
    epreuve
  }: {
    libelle: string;
    motif: string;
    /** Les élèves dont la copie a changé. */
    personneIds: string[];
    /** Pour une correction de l'épreuve : ses classes et son année. */
    epreuve: { classeIds: string[]; annee: string } | null;
  }
): Promise<void> {
  if (!creds) return;
  const ids = new Set(personneIds);
  if (epreuve && epreuve.classeIds.length) {
    const inscrits = await base
      .select({ personneId: inscriptions.personneId })
      .from(inscriptions)
      .where(and(inArray(inscriptions.classeId, epreuve.classeIds), eq(inscriptions.annee, epreuve.annee)));
    for (const i of inscrits) ids.add(i.personneId);
  }
  if (ids.size === 0) return;

  const adresses = (
    await base.select({ email: personnes.email }).from(personnes).where(inArray(personnes.id, [...ids]))
  )
    .map((p) => p.email?.trim().toLowerCase())
    .filter((e): e is string => !!e);
  if (adresses.length === 0) return;

  const sujet = `Note corrigée — ${libelle}`;
  const corps = `${motif}\n\n${urlDuSocle()}/sis/fiche`;
  try {
    if (adresses.length === 1) {
      await expedierCourrier(creds, { destinataire: adresses[0], sujet, corps, lien: '/sis/fiche' });
    } else {
      await expedierCourrier(creds, { destinataire: creds.username, copiesCachees: adresses, sujet, corps, lien: '/sis/fiche' });
    }
  } catch (erreur) {
    logger.warn('SIS : la correction n’a pas pu être annoncée', {
      error: erreur instanceof Error ? erreur.message : 'inconnu'
    });
  }
}
