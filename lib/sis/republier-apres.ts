/**
 * **Le calendrier suit le geste** (chantier 0.03.7, lot 3).
 *
 * Tout geste qui recalcule des séances ou des colles — une règle, une
 * période, un devoir, le colloscope — republie le calendrier des classes
 * qu'il a touchées. Au nom de qui agit, comme *Publier*
 * (`poussee-calendrier.ts`) ; **après la réponse** (`after`), pour que
 * l'écran n'attende pas les quelques secondes de chaque classe. Un refus se
 * trace et se consigne : il ne défait jamais le geste, et la republication
 * de la nuit rattrape.
 */
import { after, type NextRequest } from 'next/server';
import { baseSis } from '@/db/client';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { pousserLaClasse } from '@/lib/sis/calendrier-de-la-classe';
import type { BilanDuCalcul } from '@/lib/sis/temps-en-base';
import { tracer } from '@/lib/sis/trace';
import { logger } from '@/lib/logger';

export async function republierApres(request: NextRequest, touchees: BilanDuCalcul | string[]): Promise<void> {
  const classeIds = [...new Set(Array.isArray(touchees) ? touchees : touchees.classes.map((c) => c.classeId))];
  if (!classeIds.length) return;
  const creds = await getStalwartCredentials(request);
  if (!creds) return;
  after(async () => {
    const base = baseSis();
    for (const classeId of classeIds) {
      try {
        const r = await pousserLaClasse(creds, base, classeId);
        if (!r.ok) continue;
        const { posees, corrigees, retirees } = r.resultat;
        if (posees + corrigees + retirees === 0) continue;
        await tracer({
          sujet: creds.username,
          role: 'geste',
          genre: 'ecriture',
          objet: 'calendrier',
          objetId: classeId,
          detail: `${r.classe} → ${r.resultat.groupe} : ${posees} posée(s), ${corrigees} corrigée(s), ${retirees} retirée(s), après le geste`
        });
      } catch (error) {
        logger.warn('SIS : le calendrier d’une classe n’a pas suivi le geste', { classeId, error: error instanceof Error ? error.message : 'inconnu' });
      }
    }
  });
}
