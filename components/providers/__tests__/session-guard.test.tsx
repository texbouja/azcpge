import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render } from '@testing-library/react';

// Le garde de session : l'oreille de l'onglet, et sa revalidation au retour
// de cache. C'est lui qui referme la faille du bouton Précédent — une page
// revenue du cache garde son client JMAP vivant et les identifiants qu'il
// tient, sur un poste partagé comme ailleurs.

const etatAuth = {
  isAuthenticated: true,
  client: {} as unknown,
  activeAccountId: 'compte-1',
  oublierSession: vi.fn(),
};

const redirectToLogin = vi.fn();
const saveRedirectAfterLogin = vi.fn();

vi.mock('@/stores/auth-store', () => ({
  useAuthStore: { getState: () => etatAuth },
  redirectToLogin: (...args: unknown[]) => redirectToLogin(...args),
  saveRedirectAfterLogin: (...args: unknown[]) => saveRedirectAfterLogin(...args),
  marquerSessionExpiree: vi.fn(),
}));

vi.mock('@/stores/account-store', () => ({
  useAccountStore: {
    getState: () => ({
      getAccountById: (id: string) => (id === 'compte-1' ? { cookieSlot: 2 } : undefined),
      getActiveAccount: () => ({ cookieSlot: 2 }),
    }),
  },
}));

const apiFetch = vi.fn();
vi.mock('@/lib/browser-navigation', () => ({
  apiFetch: (...args: unknown[]) => apiFetch(...args),
}));

const { SessionGuard } = await import('@/components/providers/session-guard');

function retourDeCache() {
  const evenement = new Event('pageshow') as PageTransitionEvent;
  Object.defineProperty(evenement, 'persisted', { value: true });
  window.dispatchEvent(evenement);
}

describe('garde de session — le retour de cache', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    etatAuth.isAuthenticated = true;
    etatAuth.client = {};
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('démonte la session quand le serveur ne la connaît plus', async () => {
    apiFetch.mockResolvedValue({ ok: false, status: 401 });
    render(<SessionGuard />);

    retourDeCache();
    await vi.waitFor(() => expect(etatAuth.oublierSession).toHaveBeenCalled());

    // Et il demande l'emplacement du compte actif, pas le 0 : c'est le même
    // piège que les chemins de restauration du lot 2.
    expect(apiFetch).toHaveBeenCalledWith('/api/auth/session?slot=2', { method: 'PUT' });
    expect(redirectToLogin).toHaveBeenCalled();
    // La page où l'on était est retenue d'abord : la connexion y ramène —
    // celle qu'une notification venait d'ouvrir comprise (0.04.3).
    expect(saveRedirectAfterLogin).toHaveBeenCalled();
    expect(saveRedirectAfterLogin.mock.invocationCallOrder[0]).toBeLessThan(redirectToLogin.mock.invocationCallOrder.at(-1)!);
  });

  it('ne touche à rien quand la session est toujours là', async () => {
    apiFetch.mockResolvedValue({ ok: true });
    render(<SessionGuard />);

    retourDeCache();
    await vi.waitFor(() => expect(apiFetch).toHaveBeenCalled());

    expect(etatAuth.oublierSession).not.toHaveBeenCalled();
    expect(redirectToLogin).not.toHaveBeenCalled();
  });

  it('ne déconnecte pas sur un réseau injoignable', async () => {
    apiFetch.mockRejectedValue(new TypeError('Failed to fetch'));
    render(<SessionGuard />);

    retourDeCache();
    await vi.waitFor(() => expect(apiFetch).toHaveBeenCalled());

    // Un doute n'est pas une révocation : déconnecter ici punirait une
    // coupure de réseau, et la vraie révocation se reverra au retour suivant.
    expect(etatAuth.oublierSession).not.toHaveBeenCalled();
  });
});
