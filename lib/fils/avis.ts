/**
 * **Aviser d'un message** (chantier 0.23.1) — à chacun sous sa raison la
 * plus forte (mention, réponse, commentaire), à la cadence des fils : un
 * avis par heure, par fil et par personne. De l'adresse de qui écrit. Un
 * avis qui échoue ne retire rien : le message est écrit.
 */
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type * as schema from '@/db/schema';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';
import { expedierCourrier } from '@/lib/sis/courrier';
import { logger } from '@/lib/logger';
import { aAviser } from './fils-en-base';
import { avisDuFil, destinatairesDuMessage } from './regles';

type Base = PostgresJsDatabase<typeof schema>;

export async function aviserDuMessage({
  base,
  creds,
  filId,
  ecrivain,
  de,
  lien,
  ouvrir = lien,
  auteurs = [],
  reponduA = null,
  cites = [],
}: {
  base: Base;
  creds: StalwartCredentials | null;
  filId: string;
  ecrivain: string;
  /** Ce dont le fil parle : le titre de l'objet. */
  de: string;
  lien: string;
  /** Ce que touche la notification du téléphone (`X-Azcpge-Lien`) ; le lien, par défaut. */
  ouvrir?: string;
  auteurs?: string[];
  reponduA?: string | null;
  cites?: string[];
}): Promise<void> {
  if (!creds) return;
  try {
    const voulus = destinatairesDuMessage({ ecrivain, auteurs, reponduA, cites });
    const retenus = new Set(await aAviser(base, filId, voulus.map((v) => v.destinataire)));
    for (const { destinataire, raison } of voulus.filter((v) => retenus.has(v.destinataire))) {
      await expedierCourrier(creds, { destinataire, ...avisDuFil(raison, de, lien), lien: ouvrir }).catch((error) =>
        logger.error('Fils : un avis n’est pas parti', { raison, error: error instanceof Error ? error.message : 'inconnu' })
      );
    }
  } catch (error) {
    logger.error('Fils : les avis ne sont pas partis', { error: error instanceof Error ? error.message : 'inconnu' });
  }
}
