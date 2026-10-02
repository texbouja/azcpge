import { serverStalwartJmap } from '@/lib/stalwart/jmap-server';
import { fetchJmapSession } from '@/lib/stalwart/jmap-api';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';
import { CourrierRefuse, expedierCourrier } from '@/lib/sis/courrier';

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
  /** Absent sous l'identité du socle : l'invitation porte un lien (0.15). */
  motDePasse?: string;
  /** Où se connecter, tel que le navigateur a joint le socle. */
  url: string;
  sujet: string;
  corps: string;
}

/**
 * Expédie l'invitation depuis la boîte de qui invite.
 *
 * **L'envoi lui-même vit dans `lib/sis/courrier.ts`** : il sert aussi au
 * rappel d'appel, et deux chemins d'envoi finiraient par diverger. Ce qui
 * reste ici est ce qui appartient à l'invitation — elle part au nom de qui
 * invite, jamais d'un compte de service.
 */
export async function expedierInvitation(creds: StalwartCredentials, courrier: Courrier): Promise<void> {
  try {
    await expedierCourrier(creds, courrier);
  } catch (erreur) {
    // Le refus garde son nom d'ici : la route d'invitation le lit.
    if (erreur instanceof CourrierRefuse) throw new InvitationRefusee(erreur.message, erreur.code);
    throw erreur;
  }
}
