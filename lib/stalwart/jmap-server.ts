/**
 * L'appel JMAP côté serveur, avec les credentials chiffrés du compte courant.
 *
 * Le navigateur a son pass-through (`stalwartJmap`, dans `jmap-passthrough.ts`),
 * qui repasse par une route HTTP ; une route serveur, elle, parle directement
 * à Stalwart — mêmes appels, même sémantique, et le même repli sur l'`apiUrl`
 * du document de session quand `/jmap/` n'est pas le chemin de ce déploiement
 * (précédent : la route du pass-through, `app/api/account/stalwart/jmap/route.ts`).
 */
import { fetchJmapSession, postJmap, rebaseApiUrl } from '@/lib/stalwart/jmap-api';
import {
  STALWART_JMAP_USING,
  type JmapMethodCall,
  type JmapMethodResponse
} from '@/lib/stalwart/jmap-passthrough';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';

/**
 * `using` déclare les capacités de l'appel. Par défaut le cœur et la gestion
 * (`urn:stalwart:jmap`), ce que font toutes les routes d'annuaire — mais un
 * envoi de courrier vit sous d'autres capacités, et les appeler sans les
 * déclarer fait répondre `unknownMethod`. On les passe donc à l'appel plutôt
 * que d'élargir la liste commune : une route de gestion n'a aucune raison de
 * réclamer le droit d'expédier.
 */
export async function serverStalwartJmap(
  creds: StalwartCredentials,
  methodCalls: JmapMethodCall[],
  using: readonly string[] = STALWART_JMAP_USING
): Promise<JmapMethodResponse[]> {
  const body = JSON.stringify({ using, methodCalls });
  const options = { trusted: creds.trusted };

  const directUrl = `${creds.serverUrl}/jmap/`;
  let response = await postJmap(directUrl, creds.authHeader, body, options);

  if (response.status === 404) {
    const session = await fetchJmapSession(creds.serverUrl, creds.authHeader, options);
    const apiUrl = rebaseApiUrl(session, creds.serverUrl);
    if (apiUrl && apiUrl !== directUrl) {
      response = await postJmap(apiUrl, creds.authHeader, body, options);
    }
  }

  if (!response.ok) {
    throw new Error(`Stalwart a répondu HTTP ${response.status} sur /jmap.`);
  }

  const data = (await response.json()) as { methodResponses?: JmapMethodResponse[] };
  const responses = data.methodResponses ?? [];

  // Une erreur de méthode en première position est l'échec du premier appel —
  // le pass-through navigateur la lève pareil.
  const first = responses[0];
  if (first && first[0] === 'error') {
    const result = first[1] as { type?: string; description?: string };
    throw new Error(result.description || result.type || 'Erreur JMAP');
  }

  return responses;
}
