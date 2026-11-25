import { sansLesDispenses } from '@/lib/sis/dispenses';
import { and, eq, inArray } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { inscriptions, periodesClasses } from '@/db/schema';
import { collesDesEleves } from '@/lib/sis/colles-suivi';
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
 */
export async function notesDuDevoirColles(
  base: Base,
  devoir: { periodeId: string; matiereId: string | null; jour: string },
  annee: string,
  bornes: Array<{ debut: string; fin: string; rang: number }>
): Promise<{ eleves: Array<{ personneId: string; classeId: string }>; moyennes: Map<string, number | null> }> {
  const cibles = await base.select({ classeId: periodesClasses.classeId }).from(periodesClasses).where(eq(periodesClasses.periodeId, devoir.periodeId));
  const classeIds = cibles.map((c) => c.classeId);
  // Un élève dispensé de la matière n'a pas de moyenne de colles à porter (0.04.12).
  const eleves = await sansLesDispenses(
    base,
    annee,
    devoir.matiereId,
    classeIds.length
      ? await base
          .select({ personneId: inscriptions.personneId, classeId: inscriptions.classeId })
          .from(inscriptions)
          .where(and(inArray(inscriptions.classeId, classeIds), eq(inscriptions.annee, annee)))
      : []
  );
  const colles = await collesDesEleves(base, { annee, eleveIds: eleves.map((e) => e.personneId) });
  const tri = trimestreDuJour(devoir.jour, bornes as never);
  const moyennes = new Map<string, number | null>();
  for (const e of eleves) {
    const lues = colles.get(e.personneId)?.find((m) => m.matiereId === devoir.matiereId)?.colles ?? [];
    moyennes.set(e.personneId, moyenneDeColles(tri ? collesEntre(lues, tri.debut.slice(0, 10), tri.fin.slice(0, 10)) : lues));
  }
  return { eleves, moyennes };
}
