import { identiteDuSocle } from '@/lib/identite/mode';
import { poserLesRoles } from '@/lib/identite/roles';
import { serverStalwartJmap } from '@/lib/stalwart/jmap-server';
import { fetchJmapSession } from '@/lib/stalwart/jmap-api';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';
import { nomAffiche } from '@/lib/sis/noms';
import { resoudreLesGroupes } from '@/lib/lms/annuaire';
import type { GroupesVoulus } from '@/lib/lms/groupes';

/**
 * **La poussée dans l'annuaire — le geste, et rien de plus.**
 *
 * Le SIS est un client JMAP du contenu Stalwart, au même titre et suivant les
 * mêmes patterns que les modules de Bulwark : il parle à l'annuaire avec les
 * credentials de **qui agit**. Aucun compte de service, aucun pouvoir propre —
 * un `superStaff` qui pousse le fait sous son nom, et l'annuaire le sait.
 *
 * **Rien ne s'écrit en base ici.** La base SIS porte l'intention, l'annuaire
 * porte le fait ; recopier le second dans la première créerait un duplicata
 * qui vieillirait en silence. La liste reconstate à chaque rendu.
 */
export interface CibleDePoussee {
  /** L'adresse du centre — l'identité, et la clé de liaison. */
  email: string;
  prenom: string;
  nom: string;
  /**
   * Le canal d'invitation. **Il ne monte pas dans l'annuaire** : un alias
   * Stalwart est une adresse *du domaine*, et l'adresse personnelle d'une
   * personne n'en est pas une. Elle reste en base SIS, où elle sert à ce
   * pour quoi elle existe — porter l'invitation.
   */
  mailSecondaire?: string | null;
  /** Le nom du rôle maison à porter : `eleve`, `tutor`… */
  role: string;
  /** Le nom de la classe, si la personne en a une — elle est un groupe. */
  classe?: string | null;
  /**
   * **Les groupes voulus, et ceux que le SIS tient** (`lib/lms/groupes.ts`).
   * Quand ils sont là, ils remplacent la seule classe : la personne garde ses
   * promotions passées, et les groupes que le SIS ne tient pas restent.
   */
  groupes?: { voulus: GroupesVoulus; tenus: Set<string> };
  /**
   * **Le plafond du compte dans Stalwart**, en octets (0.10.4) — le
   * garde-fou contre le disque plein. Absent ou nul : on n'y touche pas.
   */
  plafond?: number | null;
}

export interface ResultatPoussee {
  etat: 'cree' | 'aligne';
  /** Ce qui n'a pas pu se faire sans que le reste échoue — ex. un groupe absent. */
  reserves: string[];
}

export class PousseeRefusee extends Error {
  constructor(
    message: string,
    /** Le code JMAP, tel que Stalwart le nomme — `forbidden`, `invalidProperties`… */
    readonly code: string
  ) {
    super(message);
    this.name = 'PousseeRefusee';
  }
}

interface Compte {
  id: string;
  /**
   * La **variante** de l'objet — `User` ou `Group`, tel que le schéma du
   * serveur les publie (`describe Account` : « Variants: User, Group »). Ce
   * n'est pas un champ ordinaire : il ne revient que si on le demande dans
   * `properties`, et c'est le seul moyen de distinguer une personne d'une
   * classe dans une même liste.
   */
  '@type'?: string;
  name?: string;
  description?: string | null;
  aliases?: string[] | null;
  roles?: { '@type'?: string; roleIds?: Record<string, boolean> } | null;
  memberGroupIds?: Record<string, boolean> | null;
}

function resultat<T>(reponses: Array<[string, unknown, string]>, methode: string): T | undefined {
  return reponses.find((r) => r[0] === methode)?.[1] as T | undefined;
}

/**
 * Pousse une personne dans l'annuaire : crée le compte s'il manque, l'aligne
 * s'il existe.
 *
 * Un compte créé est **muet** — `credentials: {}` — parce qu'inscrire n'est
 * pas activer : l'invitation est un geste séparé, et un compte muet lié est un
 * état parfaitement licite.
 */
export async function pousserDansAnnuaire(
  creds: StalwartCredentials,
  cible: CibleDePoussee
): Promise<ResultatPoussee> {
  const session = await fetchJmapSession(creds.serverUrl, creds.authHeader, { trusted: creds.trusted });
  const accountId = session?.primaryAccounts?.['urn:stalwart:jmap'];

  if (!accountId) throw new PousseeRefusee('Le document de session ne dit pas le compte courant.', 'session');

  const adresse = cible.email.trim().toLowerCase();
  const [partieLocale, domaine] = adresse.split('@');
  const reserves: string[] = [];

  // Un seul aller-retour pour tout ce qu'il faut savoir : les comptes du
  // domaine (pour trouver celui-ci et les groupes), et les rôles (pour
  // traduire un nom de convention en identifiant).
  const etat = await serverStalwartJmap(creds, [
    ['x:Domain/query', {}, 'd'],
    ['x:Domain/get', { '#ids': { resultOf: 'd', name: 'x:Domain/query', path: '/ids' }, properties: ['name'] }, 'dg'],
    ['x:Account/query', { accountId }, 'q'],
    [
      'x:Account/get',
      {
        accountId,
        '#ids': { resultOf: 'q', name: 'x:Account/query', path: '/ids' },
        properties: ['@type', 'name', 'description', 'roles', 'memberGroupIds']
      },
      'g'
    ],
    ['x:Role/get', {}, 'r']
  ]);

  const comptes = resultat<{ list?: Array<Compte> }>(etat, 'x:Account/get')?.list ?? [];
  const roles = resultat<{ list?: Array<{ id: string; description?: string | null }> }>(etat, 'x:Role/get')?.list ?? [];

  // `domainId` est un **identifiant**, pas le nom du domaine : « mpstar.ma »
  // y est refusé (`invalidPatch`). Il se résout par le nom, constaté.
  const domaines = resultat<{ list?: Array<{ id: string; name?: string }> }>(etat, 'x:Domain/get')?.list ?? [];
  const domainId = domaines.find((d) => d.name?.trim().toLowerCase() === domaine)?.id;

  if (!domainId) {
    throw new PousseeRefusee(`Le domaine « ${domaine} » n'existe pas dans l'annuaire.`, 'domaine_absent');
  }

  const roleId = roles.find((r) => r.description?.trim() === cible.role)?.id;

  if (!roleId) {
    // Pousser un rôle qui n'existe pas donnerait un compte sans droits dont
    // personne ne verrait le défaut avant la première connexion.
    throw new PousseeRefusee(`Le rôle « ${cible.role} » n'existe pas dans l'annuaire.`, 'role_absent');
  }

  // Une classe et une personne peuvent porter le même nom : on ne cherche la
  // personne que parmi les `User`.
  const existant = comptes.find(
    (c) => c['@type'] === 'User' && c.name?.trim().toLowerCase() === partieLocale
  );

  // La classe est un groupe. Les neuf classes du centre en sont déjà, et une
  // classe absente ne fait pas échouer la poussée : la personne existe, son
  // rattachement se corrige. On le dit, on ne le tait pas.
  let groupeId: string | undefined;
  let appartenances: Record<string, boolean> | undefined;

  if (cible.groupes) {
    const resolus = await resoudreLesGroupes(
      creds,
      accountId,
      domainId,
      comptes,
      Object.keys(existant?.memberGroupIds ?? {}),
      cible.groupes.voulus,
      cible.groupes.tenus
    );
    appartenances = resolus.memberGroupIds;
    reserves.push(...resolus.reserves);
  } else if (cible.classe) {
    const cherche = cible.classe.trim().toLowerCase().replace(/\s+/g, '');
    groupeId = comptes.find(
      (c) => c['@type'] === 'Group' && c.name?.trim().toLowerCase().replace(/\s+/g, '') === cherche
    )?.id;

    if (!groupeId) reserves.push('groupe_absent');
  }

  const champs: Record<string, unknown> = {
    // « Prénom NOM », la même convention qu'en base : l'annuaire et le SIS
    // doivent afficher la même personne de la même façon.
    description: nomAffiche(cible.prenom, cible.nom),
    roles: { '@type': 'Custom', roleIds: { [roleId]: true } }
  };

  // `memberGroupIds` est un **ensemble**, sérialisé en carte : `["b"]` est
  // refusé là où `{"b": true}` passe. La même forme vaut pour les rôles.
  if (appartenances) champs.memberGroupIds = appartenances;
  else if (groupeId) champs.memberGroupIds = { [groupeId]: true };

  const reponse = existant
    ? await serverStalwartJmap(creds, [
        ['x:Account/set', { accountId, update: { [existant.id]: champs } }, 's']
      ])
    : await serverStalwartJmap(creds, [
        [
          'x:Account/set',
          {
            accountId,
            create: {
              nouveau: {
                // La variante, et non le nom de l'objet : `Account` est refusé
                // (`invalidPatch` — « Missing or invalid '@type' »).
                '@type': 'User',
                name: partieLocale,
                domainId,
                // Muet : inscrire n'est pas activer.
                credentials: {},
                ...champs
              }
            }
          },
          's'
        ]
      ]);

  interface Ecriture {
    created?: Record<string, unknown>;
    updated?: Record<string, unknown>;
    notCreated?: Record<string, { type?: string; description?: string }>;
    notUpdated?: Record<string, { type?: string; description?: string }>;
  }

  const ecrit = resultat<Ecriture>(reponse, 'x:Account/set');
  const refus = Object.values(ecrit?.notCreated ?? {})[0] ?? Object.values(ecrit?.notUpdated ?? {})[0];

  if (refus) {
    throw new PousseeRefusee(refus.description ?? 'Stalwart a refusé l’écriture.', refus.type ?? 'refus');
  }

  // **Le plafond, dans une écriture à part** (0.10.4) : un refus de Stalwart
  // sur le quota ne doit pas défaire l'inscription — il se dit, et la nuit
  // le rattrape.
  const compteId = existant?.id ?? (ecrit?.created?.nouveau as { id?: string } | undefined)?.id;
  if (cible.plafond && compteId) {
    const plafond = await serverStalwartJmap(creds, [
      ['x:Account/set', { accountId, update: { [compteId]: { quotas: { maxDiskQuota: cible.plafond } } } }, 'p']
    ]).catch(() => null);
    const pose = plafond && resultat<Ecriture>(plafond, 'x:Account/set');
    if (!pose || Object.keys(pose.notUpdated ?? {}).length) reserves.push('plafond_non_pose');
  }

  // **Sous l'identité du socle** (0.15, lot 9), le rôle vit d'abord dans le
  // socle, qui en est l'autorité ; Stalwart n'en porte que la copie.
  if (identiteDuSocle()) {
    await poserLesRoles(cible.email, nomAffiche(cible.prenom, cible.nom), [cible.role]);
  }

  return { etat: existant ? 'aligne' : 'cree', reserves };
}
