import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useEnregistrementAuto } from '@/hooks/use-enregistrement-auto';

type Props = { texte: string; pret: boolean };

const monter = (ecrire: (corps: { texte: string }, garder: boolean) => Promise<'fait' | 'local'>, initial: Props = { texte: 'a', pret: true }) =>
  renderHook(({ texte, pret }: Props) => useEnregistrementAuto({ ecrit: { texte }, pret, ecrire, surLAppareil: false }), { initialProps: initial });

describe('l’enregistrement automatique (0.36.3, 0.34.7)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('ce qui est là à l’ouverture ne s’enregistre pas', async () => {
    const ecrire = vi.fn(async () => 'fait' as const);
    const { unmount } = monter(ecrire);
    await act(async () => void (await vi.advanceTimersByTimeAsync(5000)));
    unmount();
    expect(ecrire).not.toHaveBeenCalled();
  });

  it('une frappe s’enregistre après la pause, une seule fois', async () => {
    const ecrire = vi.fn(async () => 'fait' as const);
    const { result, rerender } = monter(ecrire);
    rerender({ texte: 'ab', pret: true });
    rerender({ texte: 'abc', pret: true });
    expect(result.current.etat).toBe('attente');
    await act(async () => void (await vi.advanceTimersByTimeAsync(1600)));
    expect(ecrire).toHaveBeenCalledTimes(1);
    expect(ecrire).toHaveBeenCalledWith({ texte: 'abc' }, false);
    expect(result.current.etat).toBe('fait');
  });

  it('fermer enregistre ce qui attend, de quoi survivre à la page', async () => {
    const ecrire = vi.fn(async () => 'fait' as const);
    const { rerender, unmount } = monter(ecrire);
    rerender({ texte: 'ab', pret: true });
    unmount();
    await act(async () => void (await vi.advanceTimersByTimeAsync(0)));
    expect(ecrire).toHaveBeenCalledWith({ texte: 'ab' }, true);
  });

  it('publié, plus rien n’attend', async () => {
    const ecrire = vi.fn(async () => 'fait' as const);
    const { result, rerender, unmount } = monter(ecrire);
    rerender({ texte: 'ab', pret: true });
    act(() => result.current.publie());
    unmount();
    await act(async () => void (await vi.advanceTimersByTimeAsync(5000)));
    expect(ecrire).not.toHaveBeenCalled();
  });

  it('un échec se dit, et se retente à la frappe suivante', async () => {
    const ecrire = vi.fn().mockRejectedValueOnce(new Error('503')).mockResolvedValue('fait');
    const { result, rerender } = monter(ecrire);
    rerender({ texte: 'ab', pret: true });
    await act(async () => void (await vi.advanceTimersByTimeAsync(1600)));
    expect(result.current.etat).toBe('echec');
    rerender({ texte: 'abc', pret: true });
    await act(async () => void (await vi.advanceTimersByTimeAsync(1600)));
    expect(result.current.etat).toBe('fait');
    expect(ecrire).toHaveBeenLastCalledWith({ texte: 'abc' }, false);
  });

  it('la référence se prend quand la fenêtre est prête, pas avant', async () => {
    const ecrire = vi.fn(async () => 'fait' as const);
    const { rerender, unmount } = monter(ecrire, { texte: '', pret: false });
    rerender({ texte: 'chargé', pret: true });
    await act(async () => void (await vi.advanceTimersByTimeAsync(5000)));
    unmount();
    expect(ecrire).not.toHaveBeenCalled();
  });
});
