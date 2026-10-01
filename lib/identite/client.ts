/**
 * Le client Better Auth du navigateur (chantier 0.15) — mêmes greffons que le
 * serveur côté client : TOTP et clés d'accès. Même origine que le socle.
 */
import { createAuthClient } from 'better-auth/react';
import { twoFactorClient } from 'better-auth/client/plugins';
import { passkeyClient } from '@better-auth/passkey/client';
import { CHEMIN_IDENTITE } from '@/lib/identite/mode';

export const identiteClient = createAuthClient({
  basePath: CHEMIN_IDENTITE,
  plugins: [twoFactorClient(), passkeyClient()],
});
