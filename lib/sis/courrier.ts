/**
 * **Expédier un courrier au nom d'un compte.**
 *
 * Extrait de `lib/sis/invitation.ts`, où ce chemin était né pour l'invitation
 * seule. Il sert désormais à deux gestes qui n'ont rien à voir — inviter
 * quelqu'un, et lui rappeler qu'il n'a pas fait l'appel —, et **un seul chemin
 * d'envoi vaut mieux que deux qui divergeront**.
 *
 * **Le courrier est le porteur de notification du SIS.** Un push JMAP ne
 * transporte aucun contenu applicatif (RFC 8620 §7) : il annonce qu'un compte
 * a changé, et le client va lire. Le socle n'abonne que `EmailDelivery`. Pour
 * qu'un téléphone sonne, il faut donc qu'un message arrive — et c'est ce que
 * fait cette fonction (sous-chantier 0.04.2).
 */
import { serverStalwartJmap } from '@/lib/stalwart/jmap-server';
import { fetchJmapSession } from '@/lib/stalwart/jmap-api';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';
import { uploadFileBlob } from '@/lib/wopi/files';
import { logger } from '@/lib/logger';

export class CourrierRefuse extends Error {
  constructor(message: string, readonly code: string) {
    super(message);
    this.name = 'CourrierRefuse';
  }
}

export interface Courrier {
  /** Absent : l'avis ne part qu'en copies cachées, sans destinataire visible. */
  destinataire?: string;
  sujet: string;
  corps: string;
  /**
   * Les destinataires en copie cachée — une classe entière, sans que chacun
   * lise l'adresse des autres (avis et annonces du LMS).
   */
  copiesCachees?: string[];
  /**
   * Les pièces jointes — un rapport de colle en PDF (0.22, lot 8). Déposées
   * dans le compte de qui envoie, comme le ferait son propre webmail.
   */
  pieces?: Array<{ nom: string; type: string; octets: Buffer }>;
  /**
   * La page que l'avis désigne — une réclamation, un cahier, une publication
   * (0.04.3). Elle voyage dans l'en-tête `X-Azcpge-Lien` : toucher la
   * notification du téléphone l'ouvre, au lieu de la boîte de réception.
   */
  lien?: string;
}

/**
 * **Personne ne s'avise soi-même** (Sadik, 2 nov. 2026 : « C'est agaçant de
 * recevoir une notification par email sur une action qu'on a soi-même
 * effectuée »). Les avis partaient souvent *à* leur auteur, la classe en
 * copie cachée : l'auteur recevait sa propre annonce. L'expéditeur quitte
 * donc le destinataire et les copies ; s'il ne reste personne, rien ne part.
 * La trace de l'envoi reste dans ses *Envoyés*. Pur.
 */
export function sansLExpediteur(courrier: Pick<Courrier, 'destinataire' | 'copiesCachees'>, expediteur: string): { destinataire?: string; copiesCachees: string[] } {
  const moi = expediteur.trim().toLowerCase();
  const autre = (a: string) => a.trim().toLowerCase() !== moi;
  const destinataire = courrier.destinataire && autre(courrier.destinataire) ? courrier.destinataire : undefined;
  const copiesCachees = (courrier.copiesCachees ?? []).filter(autre);
  return destinataire ? { destinataire, copiesCachees } : { copiesCachees };
}

/** L'en-tête qui porte le lien d'un avis, lu par l'aperçu des notifications. */
export const ENTETE_LIEN = 'X-Azcpge-Lien';

function resultat<T>(reponses: Array<[string, unknown, string]>, methode: string): T | undefined {
  return reponses.find((r) => r[0] === methode)?.[1] as T | undefined;
}

/**
 * Le brouillon puis la soumission, dans le même appel : c'est le chemin que le
 * fork emprunte déjà pour tout envoi (`lib/jmap/client.ts`), et le reprendre
 * évite d'inventer une forme que le serveur refuserait.
 *
 * **Les capacités du courrier se déclarent** : `Email/set` et
 * `EmailSubmission/set` n'existent pas sous celles de la gestion.
 */
export async function expedierCourrier(
  creds: StalwartCredentials,
  courrier: Courrier
): Promise<void> {
  const adresses = sansLExpediteur(courrier, creds.username);
  if (!adresses.destinataire && !adresses.copiesCachees.length) return;
  courrier = { ...courrier, ...adresses, ...(adresses.destinataire ? {} : { destinataire: undefined }) };
  const session = await fetchJmapSession(creds.serverUrl, creds.authHeader, { trusted: creds.trusted });
  // Une clé déléguée sans lecture du courrier ne publie pas de compte de
  // courrier dans sa session : c'est le même compte, sous un autre nom.
  const compteCourrier =
    session?.primaryAccounts?.['urn:ietf:params:jmap:mail'] ??
    session?.primaryAccounts?.['urn:stalwart:jmap'] ??
    Object.keys(session?.accounts ?? {})[0];

  if (!compteCourrier) throw new CourrierRefuse('Ce compte n’a pas de boîte.', 'sans_boite');

  const COURRIER = [
    'urn:ietf:params:jmap:core',
    'urn:ietf:params:jmap:mail',
    'urn:ietf:params:jmap:submission'
  ];

  const prepare = await serverStalwartJmap(
    creds,
    [
      ['Identity/get', { accountId: compteCourrier, ids: null }, 'i'],
      ['Mailbox/query', { accountId: compteCourrier, filter: { role: 'drafts' } }, 'm'],
      ['Mailbox/query', { accountId: compteCourrier, filter: { role: 'sent' } }, 'n']
    ],
    COURRIER
  );

  const identites = resultat<{ list?: Array<{ id: string; email?: string }> }>(prepare, 'Identity/get')?.list ?? [];
  const identite = identites.find((i) => i.email?.toLowerCase() === creds.username.toLowerCase()) ?? identites[0];
  const brouillons = (prepare.find((r) => r[2] === 'm')?.[1] as { ids?: string[] } | undefined)?.ids ?? [];
  const envoyes = (prepare.find((r) => r[2] === 'n')?.[1] as { ids?: string[] } | undefined)?.ids ?? [];

  if (!identite) throw new CourrierRefuse('Aucune identité d’expédition.', 'sans_identite');
  if (brouillons.length === 0) throw new CourrierRefuse('Aucune boîte de brouillons.', 'sans_brouillons');

  const pieces = await Promise.all(
    (courrier.pieces ?? []).map(async (p) => {
      const octets = p.octets.buffer.slice(p.octets.byteOffset, p.octets.byteOffset + p.octets.byteLength) as ArrayBuffer;
      const { blobId } = await uploadFileBlob(creds, compteCourrier, octets, p.type);
      return { blobId, type: p.type, name: p.nom, disposition: 'attachment' };
    })
  );

  const envoi = await serverStalwartJmap(
    creds,
    [
      [
        'Email/set',
        {
          accountId: compteCourrier,
          create: {
            message: {
              mailboxIds: { [brouillons[0]]: true },
              keywords: { $draft: true, $seen: true },
              from: [{ email: identite.email ?? creds.username }],
              ...(courrier.destinataire ? { to: [{ email: courrier.destinataire }] } : {}),
              ...(courrier.copiesCachees?.length
                ? { bcc: courrier.copiesCachees.map((email) => ({ email })) }
                : {}),
              subject: courrier.sujet,
              ...(courrier.lien ? { [`header:${ENTETE_LIEN}:asText`]: courrier.lien } : {}),
              bodyValues: { corps: { value: courrier.corps, charset: 'utf-8' } },
              textBody: [{ partId: 'corps', type: 'text/plain' }],
              ...(pieces.length ? { attachments: pieces } : {})
            }
          }
        },
        'e'
      ],
      [
        'EmailSubmission/set',
        {
          accountId: compteCourrier,
          create: { envoi: { emailId: '#message', identityId: identite.id } },
          // **Parti, il quitte les brouillons** — comme le fait le webmail
          // (`lib/jmap/client.ts`) : rangé dans les envoyés, sans la marque de
          // brouillon, et seulement une fois la soumission acceptée. Sans
          // cela, chaque invitation et chaque rappel restait dans les
          // brouillons de qui l'avait envoyé, comme s'il n'était pas parti.
          ...(envoyes[0]
            ? { onSuccessUpdateEmail: { '#envoi': { mailboxIds: { [envoyes[0]]: true }, 'keywords/$draft': null } } }
            : {})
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
    throw new CourrierRefuse(refus?.description ?? 'L’envoi a été refusé.', refus?.type ?? 'envoi_refuse');
  }

  // Le rangement manqué ne défait pas l'envoi — le courrier est parti — mais
  // il ne doit pas se taire.
  const rangement = envoi.find((r) => r[0] === 'Email/set' && r[2] === 's')?.[1] as
    | { notUpdated?: Record<string, { type?: string; description?: string }> }
    | undefined;
  const manque = Object.values(rangement?.notUpdated ?? {})[0];
  if (manque || !envoyes[0]) {
    logger.warn('SIS : courrier parti, resté dans les brouillons', {
      cause: manque?.type ?? (envoyes[0] ? 'inconnue' : 'sans_boite_envoyes')
    });
  }
}
