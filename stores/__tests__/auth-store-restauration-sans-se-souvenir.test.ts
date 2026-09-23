import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * **Une session vivante ne se jette pas parce qu'elle est courte.**
 *
 * Jusqu'au 18 sept. 2026, ne pas cocher « rester connecté » voulait dire
 * *aucun cookie* : il n'y avait littéralement rien à restaurer, et le client
 * évinçait le compte au rechargement. Ce jour-là le serveur a changé — le
 * cookie **s'écrit toujours**, la case n'en décide que la **durée** : cookie
 * de session, qui meurt avec le navigateur, ou trente jours.
 *
 * La garde du client, elle, n'a pas suivi. Elle continuait d'évincer le
 * compte sans même demander au serveur, si bien qu'actualiser la page
 * renvoyait à l'écran de connexion **alors que la session était vivante** —
 * le symptôme que Sadik décrivait depuis le début du projet.
 *
 * C'est au serveur de trancher : il répond 200 tant que le cookie vit, 401
 * quand il a disparu, et la branche d'erreur évince alors proprement.
 */
vi.mock('@/lib/jmap/client', () => {
  // Un client de complaisance : les quelques méthodes qui comptent ici, et
  // pour tout le reste une fonction inoffensive. Poursuivre la surface réelle
  // méthode par méthode ferait de cette épreuve un miroir du client, qu'il
  // faudrait corriger à chaque ajout — alors qu'elle ne parle que de la
  // restauration.
  const creer = (serverUrl: string, username: string, password: string) => {
    const socle: Record<string, unknown> = {
      serverUrl, username, password,
      connect: vi.fn().mockResolvedValue(undefined),
      getAuthHeader: () => 'Basic amV0YWJsZQ==',
      getIdentities: vi.fn().mockResolvedValue([]),
    };
    return new Proxy(socle, {
      get(cible, prop: string) {
        if (!(prop in cible)) cible[prop] = vi.fn().mockReturnValue(false);
        return cible[prop];
      },
    });
  };
  class JMAPClient {
    constructor(serverUrl: string, username: string, password: string) {
      return creer(serverUrl, username, password) as never;
    }
    static withBearer() { throw new Error('non utilisé ici'); }
  }
  class RateLimitError extends Error {}
  return { JMAPClient, RateLimitError };
});

import { useAuthStore } from '../auth-store';
import { useAccountStore } from '../account-store';

describe('restauration d’un compte sans « rester connecté »', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    // La carte des clients vit au niveau du module, et `getAllConnectedClients`
    // n'en rend qu'une copie : la vider ne vide rien. `oublierSession` est le
    // démontage que le store expose, et sans lui la deuxième épreuve
    // retrouverait le client monté par la première.
    useAuthStore.getState().oublierSession();
    localStorage.clear();
    sessionStorage.clear();

    useAccountStore.setState({
      accounts: [{
        id: 'c1',
        label: 'sadik',
        serverUrl: 'https://mail.mpstar.ma',
        username: 'boujaida.sadik@mpstar.ma',
        authMode: 'basic',
        rememberMe: false,          // le cas de Sadik : poste partagé par défaut
        cookieSlot: 0,
        displayName: 'sadik',
        email: 'boujaida.sadik@mpstar.ma',
        lastLoginAt: Date.now(),
        isConnected: false,
        hasError: false,
        isDefault: true,
      }] as never,
      activeAccountId: 'c1',
      defaultAccountId: 'c1',
    });

    useAuthStore.setState({
      isAuthenticated: false, isLoading: false, error: null, client: null,
      serverUrl: null, username: null, authMode: 'basic', rememberMe: false,
      activeAccountId: 'c1',
    });
  });

  it('restaure le compte quand le cookie de session vit encore', async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.startsWith('/api/auth/session?slot=0') && init?.method === 'PUT') {
        return {
          ok: true, status: 200,
          json: async () => ({
            serverUrl: 'https://mail.mpstar.ma',
            username: 'boujaida.sadik@mpstar.ma',
            password: 'vivant',
          }),
        } as Response;
      }
      return { ok: true, status: 200, json: async () => ({}) } as Response;
    });
    vi.stubGlobal('fetch', fetchMock);

    await useAuthStore.getState().checkAuth();

    // Le serveur a été consulté — et non court-circuité par la case décochée.
    const appels = fetchMock.mock.calls.map(([u, i]) => `${(i as RequestInit)?.method ?? 'GET'} ${u}`);
    expect(appels, 'la restauration doit demander la session au serveur').toContain('PUT /api/auth/session?slot=0');

    // Et le compte survit.
    expect(useAccountStore.getState().accounts, 'le compte ne doit pas être évincé').toHaveLength(1);
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
  });

  it('évince quand le serveur dit que le cookie a disparu (401)', async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.startsWith('/api/auth/session?slot=0') && init?.method === 'PUT') {
        return { ok: false, status: 401, json: async () => ({}) } as Response;
      }
      return { ok: true, status: 200, json: async () => ({}) } as Response;
    });
    vi.stubGlobal('fetch', fetchMock);

    await useAuthStore.getState().checkAuth();

    expect(useAccountStore.getState().accounts, 'un cookie mort évince bien le compte').toHaveLength(0);
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
  });
});
