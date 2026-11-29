import { estDispense, lesDispenses } from '@/lib/sis/dispenses';
import { and, eq, inArray } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { inscriptions, periodesClasses } from '@/db/schema';
import { collesDesEleves } from '@/lib/sis/colles-suivi';
import type { MatiereDeColles } from '@/lib/sis/colles-moyenne';
import { collesEntre, moyenneDeColles } from '@/lib/sis/colles-moyenne';
import { trimestreDuJour } from '@/lib/sis/devoir';

type Base = ReturnType<typeof baseSis>;

/**
 * **Les notes d'un devoir « Colles »** (0.22, lots 9 et 7.1) : pour chaque
 * élève de ses classes, la moyenne de colles de sa matière sur son trimestre,
 * déjà sur 20 — lue à chaque calcul, jamais écrite. Nulle pour qui n'a aucune
 * colle notée : la direction lui pose alors une note (Sadik, 30 sept.), et
 * celle-là seule s'écrit dans `notes`.
 *
 * Commun aux moyennes, qui lisent ces notes, et à la saisie, qui ne laisse la
 * direction poser une note que là où la moyenne manque.
 *
 * **Un élève dispensé de la matière y figure, marqué** (Sadik, 29 nov.
 * 2026) : sans colle, il n'a pas de moyenne, et la direction peut lui en
 * poser une — elle compte alors, la dispense ne couvrant plus que les DS.
 */
export async function notesDuDevoirColles(
  base: Base,
  devoir: { periodeId: string; matiereId: string | null; jour: string },
  annee: string,
  bornes: Array<{ debut: string; fin: string; rang: number }>,
  /** Déjà lus par l'appelant : les colles des élèves, et les classes visées à retenir (0.13.9). */
  lu?: { colles: Map<string, MatiereDeColles[]>; classeIds: string[] }
): Promise<{ eleves: Array<{ personneId: string; classeId: string; dispense: boolean }>; moyennes: Map<string, number | null> }> {
  const classeIds = lu
    ? lu.classeIds
    : (await base.select({ classeId: periodesClasses.classeId }).from(periodesClasses).where(eq(periodesClasses.periodeId, devoir.periodeId))).map((c) => c.classeId);
  const inscrits = classeIds.length
    ? await base
        .select({ personneId: inscriptions.personneId, classeId: inscriptions.classeId })
        .from(inscriptions)
        .where(and(inArray(inscriptions.classeId, classeIds), eq(inscriptions.annee, annee)))
    : [];
  const dispenses = await lesDispenses(base, annee, inscrits.map((e) => e.personneId));
  const eleves = inscrits.map((e) => ({ ...e, dispense: estDispense(dispenses, e.personneId, devoir.matiereId) }));
  const colles = lu?.colles ?? (await collesDesEleves(base, { annee, eleveIds: eleves.map((e) => e.personneId) }));
  const tri = trimestreDuJour(devoir.jour, bornes as never);
  const moyennes = new Map<string, number | null>();
  for (const e of eleves) {
    // Un dispensé n'a pas de moyenne de colles calculée : seule compte celle qu'on lui pose.
    if (e.dispense) {
      moyennes.set(e.personneId, null);
      continue;
    }
    const lues = colles.get(e.personneId)?.find((m) => m.matiereId === devoir.matiereId)?.colles ?? [];
    moyennes.set(e.personneId, moyenneDeColles(tri ? collesEntre(lues, tri.debut.slice(0, 10), tri.fin.slice(0, 10)) : lues));
  }
  return { eleves, moyennes };
}
