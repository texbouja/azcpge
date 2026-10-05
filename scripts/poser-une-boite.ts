/**
 * **Pose une boîte Stalwart**, par l'admin de secours — la moitié d'un compte
 * que le socle ne sait pas poser seul (0.22.3). L'identité et les rôles se
 * posent ensuite dans le socle (`identite-roles.ts`, `identite-poser-compte.ts`).
 *
 *   npx tsx scripts/poser-une-boite.ts recette.scolarite@mpstar.ma "Recette SCOLARITÉ"
 *
 * Sous `deploy`, l'admin de secours dans l'environnement (`STALWART_RECOVERY_ADMIN`) :
 * où le prendre est au coffre, jamais ici. Le script ne l'écrit nulle part.
 * Une boîte déjà là n'est pas recréée : sa description seule se corrige.
 */
async function main() {
  const [adresse, description] = process.argv.slice(2);
  if (!adresse?.includes('@') || !description) throw new Error('usage : poser-une-boite.ts <adresse> "<Prénom NOM>"');
  const [nom, domaine] = adresse.toLowerCase().split('@');

  const ra = process.env.STALWART_RECOVERY_ADMIN ?? '';
  if (!ra.includes(':')) throw new Error('STALWART_RECOVERY_ADMIN manque.');
  const url = process.env.STALWART_URL ?? `https://mail.${domaine}`;
  const autorisation = `Basic ${Buffer.from(ra).toString('base64')}`;
  const session = await (await fetch(`${url}/jmap/session`, { headers: { authorization: autorisation } })).json();
  const compte = session.primaryAccounts['urn:stalwart:jmap'];
  const jmap = async (appels: unknown[]) =>
    (
      await (
        await fetch(`${url}/jmap/`, {
          method: 'POST',
          headers: { authorization: autorisation, 'content-type': 'application/json' },
          body: JSON.stringify({ using: ['urn:ietf:params:jmap:core', 'urn:stalwart:jmap'], methodCalls: appels })
        })
      ).json()
    ).methodResponses;

  const [[, d]] = await jmap([['x:Domain/query', { accountId: compte, filter: { name: domaine } }, 'd']]);
  if (!d.ids?.length) throw new Error(`Domaine inconnu de Stalwart : ${domaine}`);
  const [[, q]] = await jmap([['x:Account/query', { accountId: compte, filter: { name: nom } }, 'q']]);
  if (q.ids.length) {
    await jmap([['x:Account/set', { accountId: compte, update: { [q.ids[0]]: { description } } }, 'u']]);
    console.log(`boîte ${adresse} : déjà là (${q.ids[0]})`);
    return;
  }
  const [[, cree]] = await jmap([['x:Account/set', { accountId: compte, create: { c: { '@type': 'User', name: nom, domainId: d.ids[0], description } } }, 'c']]);
  if (!cree.created?.c) throw new Error(`boîte ${adresse} non posée : ${JSON.stringify(cree.notCreated)}`);
  console.log(`boîte ${adresse} : posée (${cree.created.c.id})`);
}

main().then(
  () => process.exit(0),
  (erreur) => {
    console.error(erreur instanceof Error ? erreur.message : erreur);
    process.exit(1);
  }
);
