import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { copieDuReleve } from '@/lib/lms/releve-des-copies';

/** **Le relevé du correcteur** (0.99, lots 5 et 10) : le filtre par nom, sans accents et dans n'importe quel ordre ; le scan remplacé, la copie retirée. */
vi.mock('next-intl', () => ({ useLocale: () => 'fr', useTranslations: () => Object.assign((k: string) => k, { has: () => false }) }));
vi.mock('@/lib/auth/active-account-slot', () => ({ getActiveAccountSlotHeaders: () => ({}) }));
const copie = (id: string, nom: string, prenom: string) =>
  copieDuReleve({ id, identifiant: null, nom, prenom, classe: 'MP1', points: [{ question: 'P1', points: 1, bareme: 2 }], rectifications: {}, aVerifier: [] });
vi.mock('@/lib/browser-navigation', () => ({
  apiFetch: vi.fn(async () => new Response(JSON.stringify({ copies: [copie('1', 'ÉLÈVE', 'Amine'), copie('2', 'AUTRE', 'Chahd'), copie('3', 'TROISIÈME', 'Ilyas')], depots: [{ id: 'd', nom: 'Scan 1.pdf', octetsRecus: 3000000, octets: 1000000, remplace: null }, { id: 'e', nom: 'Autre (2).pdf', octetsRecus: 3000000, octets: 1000000, remplace: '2' }], deposer: true })))
}));

import { CopiesCorrigees } from '../copies-corrigees';

describe('le relevé du correcteur', () => {
  it('filtre les copies par nom ou prénom, sans accents, dans tout ordre', async () => {
    render(<CopiesCorrigees publicationId="p" />);
    await screen.findByText('ÉLÈVE Amine');
    const champ = screen.getByLabelText('rechercher');
    fireEvent.change(champ, { target: { value: 'amine eleve' } });
    expect(screen.queryByText('ÉLÈVE Amine')).not.toBeNull();
    expect(screen.queryByText('AUTRE Chahd')).toBeNull();
    expect(screen.getByText(/^1\/3/)).not.toBeNull();
    fireEvent.change(champ, { target: { value: 'troisieme' } });
    expect(screen.queryByText('TROISIÈME Ilyas')).not.toBeNull();
    expect(screen.queryByText('ÉLÈVE Amine')).toBeNull();
    expect(screen.queryByText('Scan 1.pdf')).toBeNull();
    fireEvent.change(champ, { target: { value: '' } });
    expect(screen.getByText('Scan 1.pdf')).not.toBeNull();
    expect(screen.getByText('copies_importer')).not.toBeNull();
  });

  it('remplace le scan ou retire la copie, depuis la copie dépliée', async () => {
    render(<CopiesCorrigees publicationId="p" />);
    await screen.findByText('AUTRE Chahd');
    // Un nouveau scan attend pour AUTRE : l'horloge sur sa ligne, le remplacement fermé.
    expect(screen.getAllByTitle('copies_remplacement').length).toBe(1);
    fireEvent.click(screen.getByText('AUTRE Chahd'));
    expect((screen.getByText('copies_remplacer').closest('button') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByText('ÉLÈVE Amine'));
    expect((screen.getByText('copies_remplacer').closest('button') as HTMLButtonElement).disabled).toBe(false);
    expect(screen.getByText('copies_retirer_copie')).not.toBeNull();
    fireEvent.click(screen.getByText('copies_remplacer'));
    expect(await screen.findByRole('dialog', { name: 'copies_remplacer — ÉLÈVE Amine' })).not.toBeNull();
  });
});
