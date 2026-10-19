import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { InteractionDeCellule, lireLaDescription, suivante, type DescriptionDeControle } from '../interaction-de-cellule';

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

  it('le cran suivant, en boucle', () => {
    const liste: DescriptionDeControle = { nom: 'k', genre: 'curseur-liste', etiquette: 'k', defaut: 0, valeurs: ['1', '2', '3'] };
    expect([0, 1, 2].map((v) => suivante(liste, v))).toEqual([1, 2, 0]);
    const continu: DescriptionDeControle = { nom: 'phi', genre: 'curseur', etiquette: 'φ', defaut: 0, min: 0, max: 1, pas: 0.25 };
    expect([0, 0.5, 0.9, 1].map((v) => suivante(continu, v))).toEqual([0.25, 0.75, 1, 0]);
  });

  it('▶ fait avancer le curseur à chaque sortie rendue ; ⏸ l’arrête', async () => {
    const appels: number[] = [];
    let finir: () => void = () => {};
    const rejouer = (v: Record<string, unknown>) => {
      appels.push(v.n as number);
      return new Promise<void>((r) => (finir = r));
    };
    render(<InteractionDeCellule description={lireLaDescription(DESCRIPTION)!} vivante rejouer={rejouer}>{null}</InteractionDeCellule>);
    const [jouer] = screen.getAllByRole('button', { name: 'interaction_animer' });
    fireEvent.click(jouer);
    expect(appels).toEqual([10]);
    await act(async () => finir());
    await act(() => new Promise((r) => setTimeout(r, 40)));
    expect(appels).toEqual([10, 11]);
    fireEvent.click(screen.getByRole('button', { name: 'interaction_arreter' }));
    await act(async () => finir());
    await act(() => new Promise((r) => setTimeout(r, 40)));
    expect(appels).toEqual([10, 11]);
  });
});
