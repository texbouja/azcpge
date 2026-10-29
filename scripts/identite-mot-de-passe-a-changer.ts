/**
 * **Marquer un compte : mot de passe à changer** (chantier 0.15.7) — dès sa
 * prochaine connexion, le socle le mène à *Paramètres › Sécurité*, à chaque
 * écran, jusqu'à ce qu'il ait changé son mot de passe.
 *
 *   npx tsx scripts/identite-mot-de-passe-a-changer.ts --adresse a@centre [--retirer]
 *
 * L'environnement est celui du socle visé (`IDENTITE_URL`, `IDENTITE_SECRET`,
 * `SIS_DATABASE_URL`).
 */
import { identite } from '@/lib/identite/auth';
import { lever, marquer } from '@/lib/identite/mot-de-passe-a-changer';

function argument(nom: string): string | undefined {
  const i = process.argv.indexOf(`--${nom}`);
  return i > 0 ? process.argv[i + 1] : undefined;
}

const adresse = argument('adresse')?.trim().toLowerCase();
if (!adresse) {
  console.error('usage : --adresse <adresse du centre> [--retirer]');
  process.exit(2);
}

async function main(adresse: string) {
  const ctx = await identite().$context;
  const compte = await ctx.internalAdapter.findUserByEmail(adresse);
  if (!compte) throw new Error(`aucun compte : ${adresse}`);
  if (process.argv.includes('--retirer')) {
    await lever(compte.user.id);
    console.log(`marque retirée : ${adresse}`);
  } else {
    await marquer(compte.user.id);
    console.log(`mot de passe à changer à la prochaine connexion : ${adresse}`);
  }
}

main(adresse).then(
  () => process.exit(0),
  (erreur) => {
    console.error(erreur instanceof Error ? erreur.message : erreur);
    process.exit(1);
  }
);
