import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { leRecueil } from '@/lib/lms/temoignages';

/** **Les témoignages d'une année** (0.39) : l'avant-propos et *Entrer*, puis une carte par planche. */
vi.mock('katex/dist/katex.min.css', () => ({}));
vi.mock('@/components/lms/editeur/editeur.css', () => ({}));
const push = vi.fn();
vi.mock('@/i18n/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('next-intl', () => ({ useTranslations: () => (k: string, v?: Record<string, unknown>) => (v ? `${k}:${JSON.stringify(v)}` : k) }));
const recueil = leRecueil('2026')!;
vi.mock('@/lib/browser-navigation', () => ({
  apiFetch: vi.fn(async (url: string) =>
    url.includes('/encadres') ? new Response('{}', { status: 404 }) : new Response(JSON.stringify(recueil), { headers: { 'Content-Type': 'application/json' } })
  ),
}));

import { LmsTemoignages } from '../lms-temoignages';

describe('les témoignages de 2026', () => {
  beforeEach(() => push.mockReset());

  it("s'ouvrent sur l'avant-propos et ses contributeurs ; Entrer mène aux planches", async () => {
    render(<LmsTemoignages annee="2026" entre={false} />);
    await screen.findByText('Retour sur les oraux X–ENS 2026 — Filière MP');
    expect(screen.getByText('BAKHOUYA Mehdi — Lycée Louis-le-Grand')).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/@gmail/);
    fireEvent.click(screen.getByText('temoignages_entrer'));
    expect(push).toHaveBeenCalledWith('/lms/temoignages/2026/planches');
  });

  it('une carte par planche, ses chapitres, son énoncé rendu et ses témoignages repliés', async () => {
    render(<LmsTemoignages annee="2026" entre />);
    await waitFor(() => expect(document.querySelectorAll('article')).toHaveLength(40));
    // Sans IntersectionObserver (jsdom), chaque carte se rend aussitôt.
    await waitFor(() => expect(document.querySelectorAll('.katex').length).toBeGreaterThan(100));
    const temoignages = document.querySelectorAll('details.callout[data-callout="temoignage"]');
    expect(temoignages).toHaveLength(33);
    expect([...temoignages].every((d) => !d.hasAttribute('open'))).toBe(true);
    expect(screen.getAllByText('Topologie des espaces vectoriels normés').length).toBeGreaterThan(0);
  });

  it("un clic sur un chapitre filtre sur lui ; la recherche trouve dans l'énoncé, sans accents", async () => {
    render(<LmsTemoignages annee="2026" entre />);
    await waitFor(() => expect(document.querySelectorAll('article')).toHaveLength(40));
    const attendues = recueil.planches.filter((p) => p.fiche.chapitres.includes('Variables aléatoires discrètes')).length;
    fireEvent.click(screen.getAllByText('Variables aléatoires discrètes')[0]);
    await waitFor(() => expect(document.querySelectorAll('article')).toHaveLength(attendues));
    fireEvent.change(screen.getByPlaceholderText('rechercher'), { target: { value: 'esperance conditionnelle' } });
    await waitFor(() => expect(document.querySelectorAll('article')).toHaveLength(1));
  });
});

