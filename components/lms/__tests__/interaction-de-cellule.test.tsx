import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { InteractionDeCellule, lireLaDescription } from '../interaction-de-cellule';

const DESCRIPTION = JSON.stringify({
  id: 'ab12-1',
  controles: [
    { nom: 'n', genre: 'curseur-liste', etiquette: 'n', defaut: 9, valeurs: Array.from({ length: 50 }, (_, i) => String(i + 1)) },
    { nom: 'p', genre: 'curseur', etiquette: 'p', defaut: 0.5, min: 0, max: 1, pas: 0.01 },
    { nom: 'b', genre: 'case', etiquette: 'b', defaut: true },
    { nom: 'c', genre: 'choix', etiquette: 'c', defaut: 0, valeurs: ['x', 'y'] },
  ],
});

/** **@interact** (0.70.3) : les contrôles d'une interaction, dessinés par le socle. */
describe('InteractionDeCellule', () => {
  it('une description malformée ne se dessine pas', () => {
    expect(lireLaDescription('{"id": 3}')).toBeNull();
    expect(lireLaDescription('{"id": "a", "controles": [{"nom": "n", "genre": "html"}]}')).toBeNull();
    expect(lireLaDescription('pas du JSON')).toBeNull();
  });

  it('les contrôles, à leurs valeurs par défaut', () => {
    render(<InteractionDeCellule description={lireLaDescription(DESCRIPTION)!} vivante rejouer={async () => {}}>{null}</InteractionDeCellule>);
    const curseurs = screen.getAllByRole('slider') as HTMLInputElement[];
    expect(curseurs.map((c) => c.value)).toEqual(['9', '0.5']);
    expect(screen.getByText('10')).toBeTruthy();
    expect((screen.getByRole('checkbox') as HTMLInputElement).checked).toBe(true);
    expect(screen.getByRole('radio', { name: 'x' }).getAttribute('aria-checked')).toBe('true');
  });

  it('une réexécution à la fois ; la dernière valeur l’emporte', async () => {
    const appels: Array<Record<string, unknown>> = [];
    let finir: () => void = () => {};
    const rejouer = (v: Record<string, unknown>) => {
      appels.push(v);
      return new Promise<void>((r) => (finir = r));
    };
    render(<InteractionDeCellule description={lireLaDescription(DESCRIPTION)!} vivante rejouer={rejouer}>{null}</InteractionDeCellule>);
    const n = screen.getAllByRole('slider')[0];
    fireEvent.change(n, { target: { value: '19' } });
    fireEvent.change(n, { target: { value: '29' } });
    fireEvent.change(n, { target: { value: '39' } });
    expect(appels.map((v) => v.n)).toEqual([19]);
    await act(async () => finir());
    expect(appels.map((v) => v.n)).toEqual([19, 39]);
    await act(async () => finir());
    expect(appels).toHaveLength(2);
  });

  it('perdue, ses contrôles se figent', () => {
    render(<InteractionDeCellule description={lireLaDescription(DESCRIPTION)!} vivante={false} rejouer={async () => {}}>{null}</InteractionDeCellule>);
    expect((screen.getAllByRole('slider')[0] as HTMLInputElement).disabled).toBe(true);
  });
});
