import { NextResponse } from 'next/server';
import { ConfigurationIncomplete } from '@/lib/sis/configuration';
import { instantDeLHeureMurale } from '@/lib/sis/horloge';
import { assurerLaCle } from '@/lib/lms/cles';
import type { Acteur } from '@/lib/lms/acces';
import { PublicationRefusee } from '@/lib/lms/publications';
import { FichiersRefuses } from '@/lib/lms/fichiers';
import { QuotaDepasse } from '@/lib/sis/quota';
import { FichierRefuse } from '@/lib/lms/mur-fichiers';
import { CopieRefusee } from '@/lib/lms/copies-corrigees';
import { logger } from '@/lib/logger';

/** Assure la clé de l'auteur jusqu'à la plus lointaine de ses échéances. */
export async function clePourLesEcheances(acteur: Acteur, heures: Array<string | null>): Promise<void> {
  const futures = heures.filter((h): h is string => !!h).sort();
  if (futures.length === 0) return;
  const derniere = instantDeLHeureMurale(futures[futures.length - 1], acteur.fuseau);
  await assurerLaCle(acteur.base, acteur.creds, acteur.adresse, derniere, acteur.origine);
}

/** La réponse d'un échec, selon sa nature : ce qui est refusé se dit, le reste se tait. */
export function echec(error: unknown): NextResponse {
  if (error instanceof ConfigurationIncomplete) {
    return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
  }
  if (error instanceof PublicationRefusee) {
    return NextResponse.json({ error: error.code, ...(error.max !== undefined ? { max: error.max } : {}) }, { status: 409 });
  }
  if (error instanceof CopieRefusee) {
    const statut = error.code === 'copie_inconnue' ? 404 : error.code === 'trop_d_envois' ? 429 : error.code === 'copie_perdue' || error.code === 'envoi_tronque' ? 502 : error.code === 'deja_corrigee' || error.code === 'budget_epuise' || error.code === 'remplacement_en_attente' ? 409 : 400;
    return NextResponse.json({ error: error.code }, { status: statut });
  }
  if (error instanceof QuotaDepasse) return NextResponse.json(error.detail, { status: 413 });
  if (error instanceof FichiersRefuses) return NextResponse.json({ error: 'fichiers_refuses', code: error.code }, { status: 409 });
  if (error instanceof FichierRefuse) return NextResponse.json({ error: 'fichier_refuse', code: error.code, detail: error.message }, { status: 409 });
  logger.error('LMS : l’opération a échoué', { error: error instanceof Error ? error.message : 'inconnu' });
  return NextResponse.json({ error: 'indisponible' }, { status: 503 });
}
