/**
 * **Poser un compte dans l'identité du socle** (chantier 0.15) — l'adresse du
 * centre, un nom, un mot de passe. Le compte existe : son mot de passe est
 * remplacé. Sert l'essai ; l'invitation (lot 6) passera par le même chemin.
 *
 *   npx tsx scripts/identite-poser-compte.ts --adresse a@centre --nom "A B" [--mot-de-passe …]
 *
 * Sans `--mot-de-passe`, il en tire un, lisible à voix haute, et l'affiche.
 * L'environnement est celui du socle visé (`IDENTITE_URL`, `IDENTITE_SECRET`,
 * `SIS_DATABASE_URL`).
 */
import { identite } from '@/lib/identite/auth';
import { genererMotDePasseInitial } from '@/lib/sis/invitation';

function argument(nom: string): string | undefined {
  const i = process.argv.indexOf(`--${nom}`);
  return i > 0 ? process.argv[i + 1] : undefined;
}

const adresse = argument('adresse')?.trim().toLowerCase();
const nom = argument('nom')?.trim();
if (!adresse || !nom) {
  console.error('usage : --adresse <adresse du centre> --nom "<nom>" [--mot-de-passe <…>]');
  process.exit(2);
}
const motDePasse = argument('mot-de-passe') ?? genererMotDePasseInitial();

async function main(adresse: string, nom: string) {
  const ctx = await identite().$context;
  const empreinte = await ctx.password.hash(motDePasse);
  const existant = await ctx.internalAdapter.findUserByEmail(adresse, { includeAccounts: true });

  if (existant) {
    const aUnMotDePasse = existant.accounts.some((c) => c.providerId === 'credential');
    if (aUnMotDePasse) await ctx.internalAdapter.updatePassword(existant.user.id, empreinte);
    else await ctx.internalAdapter.linkAccount({ userId: existant.user.id, providerId: 'credential', accountId: existant.user.id, password: empreinte });
    console.log(`compte existant, mot de passe remplacé : ${adresse}`);
  } else {
    const utilisateur = await ctx.internalAdapter.createUser({ email: adresse, name: nom, emailVerified: true }, { method: 'admin' });
    await ctx.internalAdapter.linkAccount({ userId: utilisateur.id, providerId: 'credential', accountId: utilisateur.id, password: empreinte });
    console.log(`compte posé : ${adresse}`);
  }
  if (!argument('mot-de-passe')) console.log(`mot de passe : ${motDePasse}`);
}

main(adresse, nom).then(
  () => process.exit(0),
  (erreur) => {
    console.error(erreur);
    process.exit(1);
  }
);
