import { describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { copieDuReleve } from '@/lib/lms/releve-des-copies';

/**
 * **Le relevé du devoir** (0.99, lots 5, 10 et 13) : toutes les copies, leur
 * correcteur, la note harmonisée ; le filtre par nom, sans accents et dans
 * n'importe quel ordre ; le tri ; le scan remplacé, la copie retirée, à son
 * correcteur seul.
 */
vi.mock('next-intl', () => ({ useLocale: () => 'fr', useTranslations: () => Object.assign((k: string) => k, { has: () => false }) }));
vi.mock('@/lib/auth/active-account-slot', () => ({ getActiveAccountSlotHeaders: () => ({}) }));
// Les filtres vivent dans l'adresse ; ici, dans un état local.
vi.mock('@/hooks/use-etat-de-l-ecran', () => ({
  useEtatDeLEcran: (_cle: string, defaut = '') => useState(defaut),
  useListeDeLEcran: () => useState<string[]>([])
}));
const copie = (id: string, nom: string, prenom: string, points: number, classe: string, correcteur: string, mienne: boolean, saisie = false) => ({
  ...copieDuReleve({ id, identifiant: null, nom, prenom, classe, points: saisie ? [] : [{ question: 'P1', points, bareme: 10 }], rectifications: {}, aVerifier: [], noteSaisie: saisie ? points : null, sansPdf: saisie }),
  eleveId: `e${id}`,
  correcteur,
  mienne
});
const appels: Array<{ url: string; init?: RequestInit }> = [];
vi.mock('@/lib/browser-navigation', () => ({
  apiFetch: vi.fn(async (url: string, init?: RequestInit) => {
    appels.push({ url, init });
    if (init?.method === 'PATCH') return new Response(JSON.stringify({ copie: null, ok: true }));
    return lecture();
  })
}));
const lecture = vi.fn(
    async () =>
      new Response(
        JSON.stringify({
          copies: [
            copie('1', 'ÉLÈVE', 'Amine', 4, 'MP1', 'MOI Prof', true),
            copie('2', 'AUTRE', 'Chahd', 8, 'MP1', 'MOI Prof', true),
            copie('3', 'TROISIÈME', 'Ilyas', 6, 'MP2', 'COLLÈGUE Prof', false),
            copie('4', 'QUATRIÈME', 'Sara', 5, 'MP2', 'COLLÈGUE Prof', false, true)
          ],
          depots: [
            { id: 'd', nom: 'Scan 1.pdf', octetsRecus: 3000000, octets: 1000000, remplace: null },
            { id: 'e', nom: 'Autre (2).pdf', octetsRecus: 3000000, octets: 1000000, remplace: '2' },
            { id: 'f', nom: 'Élève bis.pdf', octetsRecus: 3000000, octets: 1000000, remplace: null, doublon: { copie: '1', nom: 'ÉLÈVE', prenom: 'Amine', retenue: 4, nouvelle: 5.5, rectifiee: false, mienne: true } }
          ],
          deposer: true,
          fourchette: { min: null, max: null, bareme: null },
          reglerLaFourchette: true,
          modifier: true,
          eleves: [{ id: 'e9', nom: 'NEUF', prenom: 'Nora', classe: 'MP1' }]
        })
      )
);

import { CopiesCorrigees } from '../copies-corrigees';

/** Les élèves des lignes, dans l'ordre du tableau. */
const lignes = () =>
  screen
    .getAllByRole('row')
    .map((r) => within(r).queryByRole('button', { expanded: false }) ?? within(r).queryByRole('button', { expanded: true }))
    .filter((b): b is HTMLElement => !!b)
    .map((b) => b.textContent?.replace(/MP\d.*$/, '').trim());

describe('le relevé du devoir', () => {
  it('filtre les copies par nom ou prénom, sans accents, dans tout ordre', async () => {
    render(<CopiesCorrigees publicationId="p" />);
    await screen.findByText('ÉLÈVE');
    const champ = screen.getByLabelText('rechercher');
    fireEvent.change(champ, { target: { value: 'amine eleve' } });
    expect(screen.queryByText('ÉLÈVE')).not.toBeNull();
    expect(screen.queryByText('AUTRE')).toBeNull();
    expect(screen.getByText(/^1\/4/)).not.toBeNull();
    fireEvent.change(champ, { target: { value: 'troisieme' } });
    expect(screen.queryByText('TROISIÈME')).not.toBeNull();
    expect(screen.queryByText('ÉLÈVE')).toBeNull();
    expect(screen.queryByText('Scan 1.pdf')).toBeNull();
    fireEvent.change(champ, { target: { value: '' } });
    expect(screen.getByText('Scan 1.pdf')).not.toBeNull();
    expect(screen.getByText('copies_importer')).not.toBeNull();
  });

  it('montre toutes les copies avec leur correcteur, filtre par correcteur, trie par note', async () => {
    render(<CopiesCorrigees publicationId="p" />);
    await screen.findByText('ÉLÈVE');
    expect(screen.getAllByText('COLLÈGUE Prof').length).toBeGreaterThan(0);
    // Sans fourchette, la note est ramenée au barème : 8/10 → 16.
    expect(screen.getByText('16')).not.toBeNull();
    fireEvent.click(screen.getByLabelText('conseils_par_classe'));
    fireEvent.click(screen.getByTitle('notes_trier_rang'));
    expect(lignes()).toEqual(['AUTRE Chahd', 'TROISIÈME Ilyas', 'QUATRIÈME Sara', 'ÉLÈVE Amine']);
    fireEvent.change(screen.getByLabelText('notes_correcteur'), { target: { value: 'COLLÈGUE Prof' } });
    expect(lignes()).toEqual(['TROISIÈME Ilyas', 'QUATRIÈME Sara']);
  });

  it("change les points d'une copie d'un collègue, et ne les envoie qu'à Enregistrer", async () => {
    render(<CopiesCorrigees publicationId="p" />);
    fireEvent.click(await screen.findByText('TROISIÈME'));
    expect(screen.queryByText('copies_remplacer')).toBeNull();
    const enregistrer = screen.getByText('copies_enregistrer').closest('button') as HTMLButtonElement;
    expect(enregistrer.disabled).toBe(true);
    fireEvent.change(screen.getByPlaceholderText('6'), { target: { value: '7,5' } });
    expect(appels.some((a) => a.init?.method === 'PATCH')).toBe(false);
    fireEvent.click(enregistrer);
    await waitFor(() => expect(appels.find((a) => a.init?.method === 'PATCH')?.init?.body).toBe(JSON.stringify({ questions: { P1: '7,5' } })));
  });

  it('change la note globale d’une note saisie', async () => {
    render(<CopiesCorrigees publicationId="p" />);
    fireEvent.click(await screen.findByText('QUATRIÈME'));
    const note = screen.getByLabelText('copies_note_globale', { selector: 'input' }) as HTMLInputElement;
    expect(note.value).toBe('5');
    fireEvent.change(note, { target: { value: '6' } });
    fireEvent.click(screen.getByText('copies_enregistrer'));
    await waitFor(() => expect(appels.filter((a) => a.init?.method === 'PATCH').at(-1)?.init?.body).toBe(JSON.stringify({ note: '6' })));
    expect(screen.getByText('copies_ajouter_notes')).not.toBeNull();
  });

  it('remplace le scan ou retire la copie, depuis la copie dépliée', async () => {
    render(<CopiesCorrigees publicationId="p" />);
    await screen.findByText('AUTRE');
    // Un nouveau scan attend pour AUTRE : l'horloge sur sa ligne et sur celle du scan, le remplacement fermé.
    expect(screen.getAllByTitle('copies_remplacement').length).toBe(2);
    fireEvent.click(screen.getByText('AUTRE'));
    expect((screen.getByText('copies_remplacer').closest('button') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByText('ÉLÈVE'));
    expect((screen.getByText('copies_remplacer').closest('button') as HTMLButtonElement).disabled).toBe(false);
    expect(screen.getByText('copies_retirer_copie')).not.toBeNull();
    fireEvent.click(screen.getByText('copies_remplacer'));
    expect(await screen.findByRole('dialog', { name: 'copies_remplacer — ÉLÈVE Amine' })).not.toBeNull();
  });

  it('signale un scan en double, et le pose à la place de la copie sur demande', async () => {
    render(<CopiesCorrigees publicationId="p" />);
    expect(await screen.findByText('copies_doublon · 4 → 5,5')).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'copies_remplacer_la_copie' }));
    // La confirmation : son bouton, dans la fenêtre.
    fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'copies_remplacer_la_copie' }));
    await waitFor(() => expect(appels.some((a) => a.url.endsWith('/depots/f') && a.init?.body === JSON.stringify({ remplacer: true }))).toBe(true));
  });
});
