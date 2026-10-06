import { describe, expect, it, vi } from 'vitest';

// 0.22.9 : Stalwart refuse `*`, `?`, `:` dans un nom de fichier — la classe
// « MP* » faisait échouer tout dépôt de son colleur.

vi.mock('@/lib/stalwart/jmap-server', () => ({ serverStalwartJmap: vi.fn() }));

const { nomPourLeDrive, nomLibre } = await import('@/lib/lms/fichiers');

describe('un nom que le Drive accepte', () => {
  it('les caractères interdits deviennent un tiret', () => {
    expect(nomPourLeDrive('MP*')).toBe('MP-');
    expect(nomPourLeDrive('Pourquoi ?')).toBe('Pourquoi -');
    expect(nomPourLeDrive('a:b<c>d|e"f')).toBe('a-b-c-d-e-f');
    expect(nomPourLeDrive('x\\y/z')).toBe('x-y-z');
  });
  it('le reste ne bouge pas, accents et tirets compris', () => {
    expect(nomPourLeDrive('Salma CHRAIBI — figure (2).png')).toBe('Salma CHRAIBI — figure (2).png');
  });
  it('un nom vide en a un', () => {
    expect(nomPourLeDrive('  ')).toBe('sans nom');
  });
  it('le nom libre se cherche parmi les noms nettoyés', () => {
    expect(nomLibre([{ id: '1', name: 'MP-', parentId: 'p' }], 'p', 'MP*')).toBe('MP- (2)');
  });
});
