import { serverStalwartJmap } from '@/lib/stalwart/jmap-server';
import { fetchJmapSession } from '@/lib/stalwart/jmap-api';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';

/**
 * **L'invitation — le geste qui rend un compte muet capable d'entrer.**
 *
 * Inscrire n'est pas activer : la poussée crée un compte sans credential, et
 * c'est ici seulement qu'un mot de passe initial se pose. Il part sur
 * l'**adresse personnelle**, la seule que la personne sache déjà relever —
 * son adresse du centre est précisément ce que l'invitation lui ouvre.
 *
 * Tout se fait **au nom de qui invite** : c'est sa boîte qui expédie, son
 * identité qui signe, ses droits qui posent la credential. Ni compte de
 * service, ni minuteur.
 */
export class InvitationRefusee extends Error {
  constructor(message: string, readonly code: string) {
    super(message);
    this.name = 'InvitationRefusee';
  }
}

/**
 * Un mot de passe initial **lisible à voix haute**, parce qu'il sera recopié
 * d'un écran de téléphone vers un clavier de salle. Quatre groupes de quatre
 * dans un alphabet sans `0/O` ni `1/l/I` — les confusions qui font qu'on
 * croit s'être trompé de mot de passe alors qu'on a mal lu.
 */
export function genererMotDePasseInitial(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const octets = new Uint8Array(16);
  crypto.getRandomValues(octets);

  const lettres = [...octets].map((o) => alphabet[o % alphabet.length]);

  return [0, 4, 8, 12].map((i) => lettres.slice(i, i + 4).join('')).join('-');
}

function resultat<T>(reponses: Array<[string, unknown, string]>, methode: string): T | undefined {
  return reponses.find((r) => r[0] === methode)?.[1] as T | undefined;
}

/**
 * Pose le mot de passe initial sur un compte de l'annuaire.
 *
 * La forme de `credentials` est celle constatée sur l'instance et consignée
 * dans AGENTS.md : une liste sérialisée en carte, dont chaque valeur porte sa
 * variante. `AccountPassword` est le self-service — il exige le mot de passe
 * courant et ne convient donc pas pour inviter quelqu'un d'autre.
 */
export async function poserMotDePasseInitial(
  creds: StalwartCredentials,
  compteId: string,
  secret: string
): Promise<void> {
  const session = await fetchJmapSession(creds.serverUrl, creds.authHeader, { trusted: creds.trusted });
  const accountId = session?.primaryAccounts?.['urn:stalwart:jmap'];

  if (!accountId) throw new InvitationRefusee('Le document de session ne dit pas le compte courant.', 'session');

  const reponse = await serverStalwartJmap(creds, [
    [
      'x:Account/set',
      {
        accountId,
        update: { [compteId]: { credentials: { '0': { '@type': 'Password', secret } } } }
      },
      's'
    ]
  ]);

  const ecrit = resultat<{ notUpdated?: Record<string, { type?: string; description?: string }> }>(
    reponse,
    'x:Account/set'
  );
  const refus = Object.values(ecrit?.notUpdated ?? {})[0];

  if (refus) {
    throw new InvitationRefusee(refus.description ?? 'L’annuaire a refusé la credential.', refus.type ?? 'refus');
  }
}

export interface Courrier {
  /** L'adresse personnelle — le canal, pas l'identité. */
  destinataire: string;
  /** L'adresse du centre, que l'invitation ouvre. */
  adresseDuCentre: string;
  motDePasse: string;
  /** Où se connecter, tel que le navigateur a joint le socle. */
  url: string;
  sujet: string;
  corps: string;
}

/**
 * Expédie l'invitation depuis la boîte de qui invite.
 *
 * Le brouillon puis la soumission, dans le même appel : c'est le chemin que le
 * fork emprunte déjà pour tout envoi (`lib/jmap/client.ts`), et le reprendre
 * évite d'inventer une forme que le serveur refuserait.
 */
export async function expedierInvitation(creds: StalwartCredentials, courrier: Courrier): Promise<void> {
  const session = await fetchJmapSession(creds.serverUrl, creds.authHeader, { trusted: creds.trusted });
  const compteCourrier = session?.primaryAccounts?.['urn:ietf:params:jmap:mail'];

  if (!compteCourrier) throw new InvitationRefusee('Ce compte n’a pas de boîte.', 'sans_boite');

  // Les capacités du courrier, déclarées : `Email/set` et
  // `EmailSubmission/set` n'existent pas sous celles de la gestion.
  const COURRIER = [
    'urn:ietf:params:jmap:core',
    'urn:ietf:params:jmap:mail',
    'urn:ietf:params:jmap:submission'
  ];

  const prepare = await serverStalwartJmap(
    creds,
    [
      ['Identity/get', { accountId: compteCourrier, ids: null }, 'i'],
      ['Mailbox/query', { accountId: compteCourrier, filter: { role: 'drafts' } }, 'm']
    ],
    COURRIER
  );

  const identites = resultat<{ list?: Array<{ id: string; email?: string }> }>(prepare, 'Identity/get')?.list ?? [];
  const identite = identites.find((i) => i.email?.toLowerCase() === creds.username.toLowerCase()) ?? identites[0];
  const brouillons = resultat<{ ids?: string[] }>(prepare, 'Mailbox/query')?.ids ?? [];

  if (!identite) throw new InvitationRefusee('Aucune identité d’expédition.', 'sans_identite');
  if (brouillons.length === 0) throw new InvitationRefusee('Aucune boîte de brouillons.', 'sans_brouillons');

  const envoi = await serverStalwartJmap(
    creds,
    [
    [
      'Email/set',
      {
        accountId: compteCourrier,
        create: {
          invitation: {
            mailboxIds: { [brouillons[0]]: true },
            keywords: { $draft: true, $seen: true },
            from: [{ email: identite.email ?? creds.username }],
            to: [{ email: courrier.destinataire }],
            subject: courrier.sujet,
            bodyValues: { corps: { value: courrier.corps, charset: 'utf-8' } },
            textBody: [{ partId: 'corps', type: 'text/plain' }]
          }
        }
      },
      'e'
    ],
    [
      'EmailSubmission/set',
      {
        accountId: compteCourrier,
        create: { envoi: { emailId: '#invitation', identityId: identite.id } }
      },
      's'
    ]
    ],
    COURRIER
  );

  const soumis = resultat<{
    created?: Record<string, unknown>;
    notCreated?: Record<string, { type?: string; description?: string }>;
  }>(envoi, 'EmailSubmission/set');
  const refus = Object.values(soumis?.notCreated ?? {})[0];

  if (refus || !soumis?.created) {
    throw new InvitationRefusee(refus?.description ?? 'L’envoi a été refusé.', refus?.type ?? 'envoi_refuse');
  }
}
