import { renderHook } from '@testing-library/react';
import { describe, it, expect, beforeEach, vi } from 'vitest';

// L'adresse tient lieu de routeur : `useSearchParams` la relit à chaque rendu.
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(window.location.search)
}));

import { useEtatDeLEcran, useFiltresDeLEcran, useListeDeLEcran } from '../use-etat-de-l-ecran';

describe('useEtatDeLEcran', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/fr/sis/colloscope');
  });

  it('lit la valeur de l’adresse, ou le défaut', () => {
    const { result } = renderHook(() => useEtatDeLEcran('vue', 'table'));
    expect(result.current[0]).toBe('table');

    window.history.replaceState(null, '', '/fr/sis/colloscope?vue=eleves');
    const { result: relu } = renderHook(() => useEtatDeLEcran('vue', 'table'));
    expect(relu.current[0]).toBe('eleves');
  });

  it('remplace l’adresse sans ajouter de pas à l’historique', () => {
    const pas = window.history.length;
    const ajout = vi.spyOn(window.history, 'pushState');
    const { result } = renderHook(() => useEtatDeLEcran('vue', 'table'));

    result.current[1]('semaine');

    expect(window.location.search).toBe('?vue=semaine');
    expect(window.history.length).toBe(pas);
    expect(ajout).not.toHaveBeenCalled();
  });

  it('n’écrit pas le défaut, et garde les autres clés', () => {
    window.history.replaceState(null, '', '/fr/sis/colloscope?vue=semaine&classe=mp2');
    const { result } = renderHook(() => useEtatDeLEcran('vue', 'table'));

    result.current[1]('table');

    expect(window.location.search).toBe('?classe=mp2');
  });

  it('passe un état nul, pour que Next relise l’adresse', () => {
    const remplace = vi.spyOn(window.history, 'replaceState');
    const { result } = renderHook(() => useEtatDeLEcran('du'));

    result.current[1]('2026-11-02');

    expect(remplace).toHaveBeenLastCalledWith(null, '', expect.any(URL));
  });
});

describe('useListeDeLEcran', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/fr/sis/classes');
  });

  it('écrit une liste séparée par des virgules, et l’efface vide', () => {
    const { result } = renderHook(() => useListeDeLEcran('classes'));
    expect(result.current[0]).toEqual([]);

    result.current[1](['a', 'b']);
    expect(window.location.search).toBe('?classes=a%2Cb');
    const { result: relu } = renderHook(() => useListeDeLEcran('classes'));
    expect(relu.current[0]).toEqual(['a', 'b']);

    relu.current[1]([]);
    expect(window.location.search).toBe('');
  });
});

describe('useFiltresDeLEcran', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/fr/sis/agenda');
  });

  it('relit les filtres qu’il a écrits, virgules et deux-points compris', () => {
    const { result } = renderHook(() => useFiltresDeLEcran<'classe' | 'texte'>());
    const filtres = [
      { critere: 'classe' as const, valeur: 'MP*' },
      { critere: 'texte' as const, valeur: 'DS 2 : chimie, physique' }
    ];

    result.current[1](filtres);

    const { result: relu } = renderHook(() => useFiltresDeLEcran<'classe' | 'texte'>());
    expect(relu.current[0]).toEqual(filtres);
  });
});
