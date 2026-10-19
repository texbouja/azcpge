import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { PreambuleSettings } from '../preambule-settings';
import { macrosDuPreambule, PREAMBULE_PAR_DEFAUT } from '@/lib/lms/preambule';

vi.mock('katex/dist/katex.min.css', () => ({}));
const apiFetch = vi.fn();
vi.mock('@/lib/browser-navigation', () => ({ apiFetch: (...a: unknown[]) => apiFetch(...a) }));
vi.mock('../settings-section', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../settings-section')>()),
  SettingsSection: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

const reponse = (corps: unknown, ok = true) => ({ ok, json: async () => corps });

/** **Paramètres › Préambule** (0.32.11). */
describe('PreambuleSettings', () => {
  beforeEach(() => {
    apiFetch.mockReset();
    apiFetch.mockResolvedValueOnce(reponse({ commandes: PREAMBULE_PAR_DEFAUT }));
  });

  it('les commandes du centre, chacune rendue', async () => {
    const { container } = render(<PreambuleSettings />);
    await waitFor(() => expect(screen.getAllByLabelText('nom')).toHaveLength(8));
    expect(container.querySelectorAll('.katex')).toHaveLength(8);
  });

  it('une définition fautive se dit, et ne s’enregistre pas', async () => {
    render(<PreambuleSettings />);
    await waitFor(() => screen.getAllByLabelText('corps'));
    fireEvent.change(screen.getAllByLabelText('corps')[3], { target: { value: '\\mathbb{R' } });
    expect(screen.getByRole('alert').textContent).toMatch(/\\R : accolades/);
    expect(screen.getByText('enregistrer').closest('button')).toBeDisabled();
  });

  it('enregistré : la page prend le préambule aussitôt', async () => {
    render(<PreambuleSettings />);
    await waitFor(() => screen.getAllByLabelText('nom'));
    fireEvent.click(screen.getByText('ajouter'));
    const noms = screen.getAllByLabelText('nom');
    fireEvent.change(noms[noms.length - 1], { target: { value: '\\abs' } });
    fireEvent.change(screen.getAllByLabelText('corps')[8], { target: { value: '\\left|#1\\right|' } });
    const voulu = [...PREAMBULE_PAR_DEFAUT, { nom: '\\abs', corps: '\\left|#1\\right|' }];
    apiFetch.mockResolvedValueOnce(reponse({ commandes: voulu }));
    fireEvent.click(screen.getByText('enregistrer'));
    await waitFor(() => expect(macrosDuPreambule()['\\abs']).toBe('\\left|#1\\right|'));
    expect(JSON.parse(apiFetch.mock.calls[1][1].body).commandes).toEqual(voulu);
  });
});
