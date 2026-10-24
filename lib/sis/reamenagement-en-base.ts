import { and, eq, gte, lte } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { reglesSeance, seances } from '@/db/schema';
import { reamenager, type Reamenagement } from '@/lib/sis/reamenagement';
import type { JourRrule } from '@/lib/sis/recurrence';

type Base = ReturnType<typeof baseSis>;

/**
 * **Réaménager une règle pour une période** (24 oct.), en base : les séances
 * de la période prennent le jour, les heures, la salle, la matière, la nature
 * et le groupe voulus, et se détachent — une correction de la série ne les
 * touche plus ; leurs jours d'origine s'écartent de la règle. Elles gardent
 * leur identifiant : l'appel, le cahier de textes et le calendrier les
 * suivent.
 */
export async function reamenagerLaRegle(
  base: Base,
  regle: { id: string; exdates: string | null },
  periode: { du: string; au: string },
  voulu: { jour: JourRrule; heureDebut: string; heureFin: string; salle: string | null; matiereId: string | null; type: string; cohorteId: string | null }
): Promise<Reamenagement> {
  return base.transaction(async (tx) => {
    const siennes = await tx
      .select({ id: seances.id, debut: seances.debut, appelLe: seances.appelLe })
      .from(seances)
      .where(and(eq(seances.regleId, regle.id), gte(seances.debut, `${periode.du} 00:00:00`), lte(seances.debut, `${periode.au} 23:59:59`)));
    const plan = reamenager(
      siennes.map((x) => ({ id: x.id, debut: x.debut, appelFait: !!x.appelLe })),
      periode,
      voulu,
      regle.exdates
    );
    for (const d of plan.deplacees) {
      await tx
        .update(seances)
        .set({ debut: d.debut, fin: d.fin, salle: voulu.salle, matiereId: voulu.matiereId, type: voulu.type, cohorteId: voulu.cohorteId, detachee: true })
        .where(eq(seances.id, d.id));
    }
    if (plan.deplacees.length) await tx.update(reglesSeance).set({ exdates: plan.exdates }).where(eq(reglesSeance.id, regle.id));
    return plan;
  });
}
