/**
 * **Parler à MAS et à Synapse** (chantier 0.95) — depuis le socle, par le
 * réseau des conteneurs ; rien de cela ne passe par nginx.
 *
 * MAS : son API d'administration, par le client du socle
 * (`client_credentials`, `urn:mas:admin`). Synapse : au nom de `sisadmin@`,
 * par un jeton que MAS lui délivre le temps d'une tâche — aucun compte de
 * service (FOUNDATIONS).
 */
export const SERVEUR = 'mpstar.ma';
/** Le fournisseur amont de MAS : le socle (`exploitation/matrix/mas/config.yaml`). */
export const FOURNISSEUR = '01M62DYRHN633BK35YWFJX88E4';
const CLIENT = '01M62DYRHZRD7G4DNRAV6XBC0M';
const MAS = process.env.MATRIX_MAS_INTERNE ?? 'http://mas:8080/auth';
const MAS_ADMIN = process.env.MATRIX_MAS_ADMIN ?? 'http://mas:8083';
const SYNAPSE = process.env.MATRIX_SYNAPSE_INTERNE ?? 'http://synapse:8008';

export class MatrixRefuse extends Error {
  constructor(readonly statut: number, message: string) {
    super(message);
    this.name = 'MatrixRefuse';
  }
}

async function appel<T>(url: string, init: RequestInit & { jeton: string }): Promise<T> {
  const { jeton, ...reste } = init;
  const r = await fetch(url, { ...reste, headers: { authorization: `Bearer ${jeton}`, 'content-type': 'application/json', ...(reste.headers ?? {}) } });
  if (!r.ok) throw new MatrixRefuse(r.status, `${reste.method ?? 'GET'} ${new URL(url).pathname} : ${r.status} ${(await r.text()).slice(0, 200)}`);
  return (r.status === 204 ? undefined : await r.json()) as T;
}

/** Le jeton d'administration de MAS. */
export async function jetonMas(): Promise<string> {
  const secret = process.env.MATRIX_MAS_SECRET;
  if (!secret) throw new Error('MATRIX_MAS_SECRET manque.');
  const r = await fetch(`${MAS}/oauth2/token`, {
    method: 'POST',
    headers: { authorization: `Basic ${Buffer.from(`${CLIENT}:${secret}`).toString('base64')}`, 'content-type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=client_credentials&scope=urn%3Amas%3Aadmin'
  });
  if (!r.ok) throw new MatrixRefuse(r.status, `jeton de MAS : ${r.status}`);
  return ((await r.json()) as { access_token: string }).access_token;
}

export interface CompteMas {
  id: string;
  username: string;
  locked: boolean;
  deactivated: boolean;
  admin: boolean;
}

type Ressource<A> = { id: string; attributes: A };
type AttributsCompte = { username: string; locked_at: string | null; deactivated_at: string | null; admin: boolean };
const compte = (r: Ressource<AttributsCompte>): CompteMas => ({
  id: r.id,
  username: r.attributes.username,
  locked: !!r.attributes.locked_at,
  deactivated: !!r.attributes.deactivated_at,
  admin: r.attributes.admin
});

export const mas = (jeton: string) => {
  const api = <T>(chemin: string, init: RequestInit = {}) => appel<T>(`${MAS_ADMIN}/api/admin/v1${chemin}`, { ...init, jeton });
  return {
    async comptes(): Promise<CompteMas[]> {
      const tous: CompteMas[] = [];
      let apres = '';
      for (;;) {
        const r = await api<{ data: Ressource<AttributsCompte>[] }>(`/users?page[first]=100${apres ? `&page[after]=${apres}` : ''}`);
        tous.push(...r.data.map(compte));
        if (r.data.length < 100) return tous;
        apres = r.data[r.data.length - 1].id;
      }
    },
    async creer(username: string, nom: string, adresse: string, sujet: string): Promise<CompteMas> {
      const { data } = await api<{ data: Ressource<AttributsCompte> }>('/users', { method: 'POST', body: JSON.stringify({ username, displayname: nom }) });
      await api('/user-emails', { method: 'POST', body: JSON.stringify({ user_id: data.id, email: adresse }) });
      await api('/upstream-oauth-links', { method: 'POST', body: JSON.stringify({ user_id: data.id, provider_id: FOURNISSEUR, subject: sujet, human_account_name: adresse }) });
      return compte(data);
    },
    async parNom(username: string): Promise<CompteMas | null> {
      try {
        return compte((await api<{ data: Ressource<AttributsCompte> }>(`/users/by-username/${encodeURIComponent(username)}`)).data);
      } catch (error) {
        if (error instanceof MatrixRefuse && error.statut === 404) return null;
        throw error;
      }
    },
    verrouiller: (id: string) => api(`/users/${id}/lock`, { method: 'POST' }),
    deverrouiller: (id: string) => api(`/users/${id}/unlock`, { method: 'POST' }),
    administrer: (id: string) => api(`/users/${id}/set-admin`, { method: 'POST', body: JSON.stringify({ admin: true }) }),
    /** Un jeton au nom d'un compte, pour une heure ; à révoquer après usage. */
    async session(id: string, nom: string): Promise<{ id: string; jeton: string }> {
      const { data } = await api<{ data: { id: string; attributes: { access_token: string } } }>('/personal-sessions', {
        method: 'POST',
        body: JSON.stringify({ actor_user_id: id, human_name: nom, scope: 'urn:matrix:client:api:* urn:synapse:admin:*', expires_in: 3600 })
      });
      return { id: data.id, jeton: data.attributes.access_token };
    },
    revoquer: (id: string) => api(`/personal-sessions/${id}/revoke`, { method: 'POST' })
  };
};

export const synapse = (jeton: string) => {
  const api = <T>(chemin: string, init: RequestInit = {}) => appel<T>(`${SYNAPSE}${chemin}`, { ...init, jeton });
  const e = encodeURIComponent;
  return {
    async salonParAlias(alias: string): Promise<string | null> {
      try {
        return (await api<{ room_id: string }>(`/_matrix/client/v3/directory/room/${e(alias)}`)).room_id;
      } catch (error) {
        if (error instanceof MatrixRefuse && error.statut === 404) return null;
        throw error;
      }
    },
    async creerLeSalon(groupe: string, nom: string): Promise<string> {
      const r = await api<{ room_id: string }>('/_matrix/client/v3/createRoom', {
        method: 'POST',
        body: JSON.stringify({
          room_alias_name: groupe,
          name: nom,
          preset: 'private_chat',
          visibility: 'private',
          initial_state: [{ type: 'm.room.history_visibility', state_key: '', content: { history_visibility: 'shared' } }],
          // On n'y entre ni n'en sort à la main : le compte du centre seul invite et exclut.
          power_level_content_override: { invite: 100, kick: 100, ban: 100, state_default: 100, events_default: 0, users_default: 0, redact: 50 }
        })
      });
      return r.room_id;
    },
    async membres(salon: string): Promise<string[]> {
      return (await api<{ members: string[] }>(`/_synapse/admin/v1/rooms/${e(salon)}/members`)).members;
    },
    /** Le compte du centre crée et tient des dizaines de salons d'un coup : hors des limites de cadence. */
    exempter: (mxid: string) => api(`/_synapse/admin/v1/users/${e(mxid)}/override_ratelimit`, { method: 'POST', body: JSON.stringify({ messages_per_second: 0, burst_count: 0 }) }),
    faireEntrer: (salon: string, mxid: string) => api(`/_synapse/admin/v1/join/${e(salon)}`, { method: 'POST', body: JSON.stringify({ user_id: mxid }) }),
    faireSortir: (salon: string, mxid: string) => api(`/_matrix/client/v3/rooms/${e(salon)}/kick`, { method: 'POST', body: JSON.stringify({ user_id: mxid }) })
  };
};
