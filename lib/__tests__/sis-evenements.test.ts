import { describe, expect, it, vi } from 'vitest';

// 0.18 : noter un événement ne fait jamais échouer le geste qui l'a produit.
vi.mock('@/lib/logger', () => ({ logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn() } }));
const { noter } = await import('@/lib/sis/evenements');

describe('noter', () => {
  it('écrit la sorte, l’acteur en minuscules et les données', async () => {
    const valeurs: unknown[] = [];
    const base = { insert: () => ({ values: async (v: unknown) => void valeurs.push(v) }) };
    await noter(base as never, { sorte: 'epreuve_rendue', acteur: ' Scol@MPSTAR.ma ', classeIds: ['mp2'], donnees: { libelle: 'DS 1', copies: 30 } });
    expect(valeurs[0]).toMatchObject({ sorte: 'epreuve_rendue', acteur: 'scol@mpstar.ma', classeIds: ['mp2'], donnees: { libelle: 'DS 1', copies: 30 } });
  });
  it('une base qui refuse ne fait pas échouer le geste', async () => {
    const base = { insert: () => ({ values: async () => { throw new Error('base'); } }) };
    await expect(noter(base as never, { sorte: 'arrivee', acteur: 'x@mpstar.ma', donnees: {} })).resolves.toBeUndefined();
  });
});
