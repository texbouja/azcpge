import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';

/** **Les droits comme un filtre** (0.20.4) : une personne retenue, la complétion continue pour la suivante. */
vi.mock('next-intl', () => ({ useTranslations: () => (k: string) => k }));
vi.mock('@/lib/auth/active-account-slot', () => ({ getActiveAccountSlotHeaders: () => ({}) }));
const CENTRE = [
  { email: 'taibi.mimoun@centre.test', nom: 'Mimoun TAIBI' },
  { email: 'hritine.abderrahman@centre.test', nom: 'Abderrahman HRITINE' }
];
vi.mock('@/lib/browser-navigation', () => ({
  apiFetch: vi.fn(async (url: string) => {
    const p = new URL(url, 'http://x').searchParams;
    const q = (p.get('q') ?? '').toLowerCase();
    const adresses = (p.get('adresses') ?? '').split(',');
    const personnes = CENTRE.filter((c) => (q ? c.nom.toLowerCase().includes(q) : adresses.includes(c.email)));
    return new Response(JSON.stringify({ personnes }), { headers: { 'Content-Type': 'application/json' } });
  })
}));

import { ChampDesDroits, type Droit } from '../champ-des-droits';

function Hote({ depart = [] }: { depart?: Droit[] }) {
  const [droits, setDroits] = useState<Droit[]>(depart);
  return (
    <>
      <ChampDesDroits droits={droits} onChange={setDroits} />
      <output data-testid="droits">{JSON.stringify(droits)}</output>
    </>
  );
}

const taper = async (texte: string) => {
  vi.useFakeTimers();
  const champ = screen.getByLabelText('chercher_personne');
  fireEvent.focus(champ);
  fireEvent.change(champ, { target: { value: texte } });
  await act(async () => {
    await vi.advanceTimersByTimeAsync(300);
  });
  vi.useRealTimers();
};

describe('le champ des droits', () => {
  it('retient plusieurs personnes l’une après l’autre, la saisie vidée à chaque fois', async () => {
    render(<Hote />);
    await taper('taib');
    fireEvent.mouseDown(await screen.findByText('Mimoun TAIBI'));
    expect((screen.getByLabelText('chercher_personne') as HTMLInputElement).value).toBe('');

    await taper('hrit');
    fireEvent.mouseDown(await screen.findByText('Abderrahman HRITINE'));
    expect(JSON.parse(screen.getByTestId('droits').textContent ?? '[]')).toEqual([
      { adresse: 'taibi.mimoun@centre.test', acces: 'lecture' },
      { adresse: 'hritine.abderrahman@centre.test', acces: 'lecture' }
    ]);
  });

  it('ne propose pas une personne déjà retenue', async () => {
    render(<Hote depart={[{ adresse: 'taibi.mimoun@centre.test', acces: 'ecriture' }]} />);
    await taper('i');
    await taper('mi');
    expect(screen.queryByRole('option', { name: /TAIBI/ })).toBeNull();
  });

  it('Entrée retient la proposition active ; Retour arrière sur une saisie vide retire la dernière', async () => {
    render(<Hote />);
    await taper('hrit');
    await screen.findByText('Abderrahman HRITINE');
    fireEvent.keyDown(screen.getByLabelText('chercher_personne'), { key: 'Enter' });
    expect(screen.getByTestId('droits').textContent).toContain('hritine.abderrahman');
    fireEvent.keyDown(screen.getByLabelText('chercher_personne'), { key: 'Backspace' });
    expect(screen.getByTestId('droits').textContent).toBe('[]');
  });
});
