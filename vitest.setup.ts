import '@testing-library/jest-dom';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

// jsdom does not implement matchMedia; components that read media queries
// (e.g. responsive layout hooks) call it during render. Provide a minimal
// no-match stub so those components can render under test.
if (typeof window !== 'undefined' && typeof window.matchMedia !== 'function') {
  window.matchMedia = (query: string): MediaQueryList => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }) as unknown as MediaQueryList;
}

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'en',
  useFormatter: () => ({
    dateTime: (d: Date | string) => String(d),
    relativeTime: (d: Date | string) => String(d),
    number: (n: number) => String(n),
  }),
}));

// L'adresse de la page de test, que les écrans lisent et réécrivent (0.11.1) :
// comme le routeur de Next, `useSearchParams` refait le rendu quand elle change.
const adresse = vi.hoisted(() => {
  const abonnes = new Set<() => void>();
  // Les tests sans navigateur (lib/, en Node) n'ont pas d'adresse.
  if (typeof window === 'undefined') return { abonnes };
  const remplacer = window.history.replaceState.bind(window.history);
  window.history.replaceState = (...a: Parameters<History['replaceState']>) => {
    remplacer(...a);
    abonnes.forEach((f) => f());
  };
  return { abonnes };
});

vi.mock('next/navigation', async () => {
  const { useSyncExternalStore } = await import('react');
  const suivre = (f: () => void) => {
    adresse.abonnes.add(f);
    return () => adresse.abonnes.delete(f);
  };
  return {
    useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
    useParams: () => ({ locale: 'en' }),
    usePathname: () => '/en',
    useSearchParams: () => new URLSearchParams(useSyncExternalStore(suivre, () => window.location.search)),
  };
});

vi.mock('@/i18n/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), back: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/en',
  Link: ({ children }: { children: React.ReactNode }) => children,
}));

afterEach(() => {
  cleanup();
  // Ce qu'un test a écrit dans l'adresse ne se lit pas dans le suivant.
  if (typeof window !== 'undefined') window.history.replaceState(null, '', '/');
});
