/**
 * **Le socle apprend les rôles du compte courant — en trois paliers.**
 *
 * Stalwart ne donne à un compte ordinaire aucun moyen de lire *ses propres*
 * rôles : `x:Account/get` exige `sysAccountGet`, qui n'est pas borné à soi,
 * et l'objet `Role` n'a pas de champ de membres (constat au journal du
 * chantier, vérifié dans la source v0.16.19). La voie officielle est
 * `GET /api/account` — les permissions effectives — et elle sépare les
 * paliers :
 *
 * 1. **`sysAccountGet` présent** (staff, superStaff, admin — porteurs par
 *    conception, § 4 du plan) : le compte lit ses rôles dans l'annuaire —
 *    `x:Account/get` (soi), puis `Role/get` pour les noms de convention ;
 * 2. **`sysRoleGet` présent, sans le premier** (eleve, tutor — l'étalon `b`
 *    ne le porte pas, un compte nu non plus) : rôle maison de palier base.
 *    Le nom fin vient du **métier** : `tutor` si la personne a des
 *    affectations, `eleve` sinon — leurs écrans sont identiques en 0.02, le
 *    nom ne sert qu'aux traces et à la portée (0.03) ;
 * 3. **ni l'un ni l'autre** : l'étalon nu — aucun rôle maison, refus par
 *    défaut.
 *
 * Règle qui en découle : **tout rôle maison de palier base porte
 * `sysRoleGet`** — à tenir à la pose de `staff`/`superStaff`, qui portent
 * `sysAccountGet` et relèvent du palier 1.
 *
 * **Sous l'identité du socle** (chantier 0.15, lot 9), les rôles se lisent
 * dans le socle, sans un appel à Stalwart ; les paliers restent les mêmes
 * (`rolesSelonLeSocle`).
 */
import { and, eq, exists, or, sql } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { affectations, cohortesAnimateurs, collesCreneaux, personnes } from '@/db/schema';
import { fetchJmapSession } from '@/lib/stalwart/jmap-api';
import { fetchPermissionsEffectives } from '@/lib/stalwart/effective-permissions';
import { serverStalwartJmap } from '@/lib/stalwart/jmap-server';
import type { JmapMethodResponse } from '@/lib/stalwart/jmap-passthrough';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';
import { logger } from '@/lib/logger';
import { identiteDuSocle } from '@/lib/identite/mode';
import { rolesDuSocle } from '@/lib/identite/roles';
import { estUnRoleDeFonction } from '@/lib/identite/fonctions';

/** Les rôles qui lisent l'annuaire — le palier 1. */
const PALIER_ANNUAIRE = new Set(['staff', 'superStaff', 'admin']);

/**
 * **Les paliers, appliqués aux rôles du socle.** Un rôle du palier 1 rend les
 * rôles tels qu'ils sont posés ; un rôle du palier base (`tutor`, `eleve`) se
 * nomme par le métier, comme avant (`estTuteur`) ; aucun rôle, aucun.
 */
export async function rolesSelonLeSocle(roles: readonly string[], enseigne: () => Promise<boolean>): Promise<string[]> {
  if (roles.some((r) => PALIER_ANNUAIRE.has(r))) return [...roles];
  // Les rôles de fonction (0.15.8) passent tels quels : ils ne font ni un
  // élève ni un professeur.
  const fonctions = roles.filter(estUnRoleDeFonction);
  if (roles.length > fonctions.length) return [(await enseigne()) ? 'tutor' : 'eleve', ...fonctions];
  return fonctions;
}

/** Les rôles du compte courant, par leur nom de convention — bruts. */
export async function lireRolesDuCompte(creds: StalwartCredentials): Promise<string[]> {
  if (identiteDuSocle()) {
    return rolesSelonLeSocle(await rolesDuSocle(creds.username), () => estTuteur(creds.username));
  }

  const permissions = await fetchPermissionsEffectives(creds);

  if (permissions.has('sysAccountGet')) {
    return await lireRolesAnnuaire(creds);
  }

  if (permissions.has('sysRoleGet')) {
    return [await estTuteur(creds.username) ? 'tutor' : 'eleve'];
  }

  return [];
}

/** Le résultat d'une méthode, ou l'échec si Stalwart ne l'a pas rendue. */
function resultat<T>(reponses: JmapMethodResponse[], methode: string): T {
  const trouve = reponses.find((reponse) => reponse[0] === methode);

  if (!trouve) {
    throw new Error(`Stalwart n’a pas rendu ${methode}.`);
  }

  return trouve[1] as T;
}

/** Palier 1 — le compte porte `sysAccountGet` : il lit ses rôles dans l'annuaire. */
async function lireRolesAnnuaire(creds: StalwartCredentials): Promise<string[]> {
  const session = await fetchJmapSession(creds.serverUrl, creds.authHeader, {
    trusted: creds.trusted
  });
  const accountId = session?.primaryAccounts?.['urn:stalwart:jmap'];

  if (!accountId) {
    throw new Error('Le document de session ne dit pas le compte courant.');
  }

  const reponses = await serverStalwartJmap(creds, [
    ['x:Account/get', { accountId, ids: [accountId], properties: ['roles'] }, 'compte']
  ]);

  interface RolesLus {
    list?: Array<{ roles?: { '@type'?: string; roleIds?: Record<string, boolean> } }>;
  }

  const roles = resultat<RolesLus>(reponses, 'x:Account/get').list?.[0]?.roles;

  // Un built-in (`User`, `Admin`, `Group`) n'est pas un rôle maison : il n'y a
  // pas de nom à résoudre. Le vocabulaire maison se filtre en aval, sur celui
  // du RBAC d'écran — « User » et « System Administrator » restent dehors.
  if (!roles || roles['@type'] !== 'Custom') {
    return [];
  }

  const ids = Object.keys(roles.roleIds ?? {});

  if (ids.length === 0) {
    return [];
  }

  const reponsesRoles = await serverStalwartJmap(creds, [['x:Role/get', { ids }, 'roles']]);

  interface RolesDefinis {
    list?: Array<{ description?: string | null }>;
  }

  const definitions = resultat<RolesDefinis>(reponsesRoles, 'x:Role/get');

  // La `description` d'un `Role` **est** le nom de convention (FOUNDATIONS,
  // déc. 7) — c'est le libellé, le rôle n'a pas de champ nom.
  return (definitions.list ?? [])
    .map((definition) =>
      typeof definition.description === 'string' ? definition.description.trim() : ''
    )
    .filter((nom) => nom !== '');
}

/**
 * Le métier nomme le palier base : une personne qui a des affectations
 * enseigne — c'est un `tutor` ; sans affectations, c'est un `eleve`.
 *
 * La liaison se fait par **l'adresse du centre**, la même clé que partout
 * ailleurs — jamais un identifiant recopié. Si la base ne répond pas, le nom
 * retombe sur `eleve`, le plus étroit des deux : les écrans de 0.02 sont
 * identiques, et la route dira de toute façon que la base manque.
 */
async function estTuteur(adresseDuCompte: string): Promise<boolean> {
  try {
    const adresse = adresseDuCompte.trim().toLowerCase();
    const lignes = await baseSis()
      .select({ id: personnes.id })
      .from(affectations)
      .innerJoin(personnes, eq(personnes.id, affectations.personneId))
      .where(eq(personnes.email, adresse))
      .limit(1);
    if (lignes.length > 0) return true;

    /**
     * **Animer une cohorte officielle, c'est enseigner** (0.14, lot 3) : un
     * colleur extérieur n'a aucune affectation, et était lu `eleve` (journal
     * 0.22, 26 sept.). Colleur d'un créneau, ou animateur nommé.
     */
    const [anime] = await baseSis()
      .select({ id: personnes.id })
      .from(personnes)
      .where(
        and(
          eq(personnes.email, adresse),
          or(
            exists(baseSis().select({ un: sql`1` }).from(collesCreneaux).where(eq(collesCreneaux.colleurId, personnes.id))),
            exists(baseSis().select({ un: sql`1` }).from(cohortesAnimateurs).where(eq(cohortesAnimateurs.personneId, personnes.id)))
          )
        )
      )
      .limit(1);
    return !!anime;
  } catch (error) {
    logger.warn('SIS : affectations illisibles, le palier base retombe sur eleve', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return false;
  }
}
