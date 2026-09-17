/**
 * Les **permissions effectives** du compte courant — le whoami officiel de
 * Stalwart.
 *
 * `GET /api/account` rend ce que le compte peut, tous rôles cumulés : la
 * liste des permissions, l'édition du serveur, sa locale. C'est le canal
 * documenté par lequel la WebUI de Stalwart adapte son interface — et celui
 * par lequel le socle sait ce que le compte peut **sans lire l'annuaire**,
 * dont l'accès exigerait des permissions d'administration.
 *
 * Documenté dans la page « API Endpoints » de la doc Stalwart et dans
 * `api/v1/openapi.yml` du dépôt. En v0.16 les permissions se sérialisent en
 * camelCase (`sysAccountGet`) ; le rendu kebab-case de la page d'autorisation
 * est éditorial (constat T1.1 du journal).
 */
import { fetchJmapServer } from '@/lib/stalwart/server-fetch';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';

interface DescripteurCompte {
  permissions?: unknown;
  edition?: string;
  locale?: string;
}

export async function fetchPermissionsEffectives(
  creds: StalwartCredentials
): Promise<Set<string>> {
  const response = await fetchJmapServer(
    `${creds.serverUrl}/api/account`,
    { headers: { Authorization: creds.authHeader } },
    creds.trusted
  );

  if (!response.ok) {
    throw new Error(`Stalwart a répondu HTTP ${response.status} sur /api/account.`);
  }

  const corps = (await response.json()) as DescripteurCompte;

  return new Set(
    Array.isArray(corps.permissions) ? corps.permissions.filter((p): p is string => typeof p === 'string') : []
  );
}
