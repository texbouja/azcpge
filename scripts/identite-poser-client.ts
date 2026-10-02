/**
 * **Enregistrer un client OIDC du socle** (chantier 0.15) — l'atelier, ou un
 * client d'essai. Rend son identifiant et son secret, qui vont dans
 * `/opt/secrets`, jamais dans le dépôt.
 *
 *   npx tsx scripts/identite-poser-client.ts --admin sisadmin@… --nom atelier --retour https://tex.mpstar.ma/oidc/login/callback
 *
 * L'enregistrement exige un administrateur de l'identité (`IDENTITE_ADMINS`) :
 * le script lui ouvre une session côté serveur, le temps d'un appel, puis la
 * ferme.
 *
 * Le client est **de confiance** : aucune page de consentement, c'est une
 * application du centre. `--sans-pkce` pour un client confidentiel qui ne sait
 * pas le PKCE — l'atelier (`passport-openidconnect` 0.1.2) : il s'authentifie
 * par son secret, et son adresse de retour est fixée ici. `--secret-dans-le-corps`
 * pour un client qui envoie son secret dans le corps (l'atelier encore). Le rôle qu'il exige se déclare à part
 * (`IDENTITE_CLIENTS_RESERVES=<client_id>:<rôle>`).
 */
import { serializeSignedCookie } from 'better-call';
import { identite } from '@/lib/identite/auth';

function argument(nom: string): string | undefined {
  const i = process.argv.indexOf(`--${nom}`);
  return i > 0 ? process.argv[i + 1] : undefined;
}

async function main(admin: string, nom: string, retour: string) {
  const ctx = await identite().$context;
  const compte = await ctx.internalAdapter.findUserByEmail(admin.toLowerCase());
  if (!compte) throw new Error(`${admin} n’a pas de compte dans l’identité du socle.`);
  const session = await ctx.internalAdapter.createSession(compte.user.id, true);
  const cookie = await serializeSignedCookie(ctx.authCookies.sessionToken.name, session.token, ctx.secret);
  const client = await identite().api.adminCreateOAuthClient({
    headers: new Headers({ cookie: cookie.split(';')[0] }),
    body: {
      client_name: nom,
      redirect_uris: [retour],
      // L'atelier (passport-openidconnect) envoie son secret dans le corps.
      token_endpoint_auth_method: process.argv.includes('--secret-dans-le-corps') ? 'client_secret_post' : 'client_secret_basic',
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      skip_consent: true,
      enable_end_session: true,
      ...(process.argv.includes('--sans-pkce') ? { require_pkce: false } : {}),
    },
  });
  await ctx.internalAdapter.deleteSession(session.token);
  console.log(`client_id=${client.client_id}`);
  console.log(`client_secret=${client.client_secret}`);
}

const admin = argument('admin');
const nom = argument('nom');
const retour = argument('retour');
if (!admin || !nom || !retour) {
  console.error('usage : --admin <adresse> --nom <nom> --retour <adresse de retour>');
  process.exit(2);
}
main(admin, nom, retour).then(
  () => process.exit(0),
  (erreur) => {
    console.error(erreur);
    process.exit(1);
  }
);
