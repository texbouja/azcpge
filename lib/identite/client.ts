/**
 * Le client Better Auth du navigateur (chantier 0.15) — mêmes greffons que le
 * serveur côté client : TOTP et clés d'accès. Même origine que le socle.
 */
import { createAuthClient } from 'better-auth/react';
import { twoFactorClient } from 'better-auth/client/plugins';
import { passkeyClient } from '@better-auth/passkey/client';
import { oauthProviderClient } from '@better-auth/oauth-provider/client';
import { CHEMIN_IDENTITE } from '@/lib/identite/mode';

export const identiteClient = createAuthClient({
  basePath: CHEMIN_IDENTITE,
  // `oauthProviderClient` : une connexion faite au milieu d'un parcours OIDC
  // (l'atelier) le reprend — le serveur rend l'adresse où continuer.
  plugins: [twoFactorClient(), passkeyClient(), oauthProviderClient()],
});
