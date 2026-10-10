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

describe('un nom libre garde son extension (0.32.5)', () => {
  it('le numéro se place avant l’extension ; un nom sans extension le prend à la fin', () => {
    const noeuds = [
      { id: '1', name: 'Cours.md', parentId: 'p' },
      { id: '2', name: 'Cours (2).md', parentId: 'p' },
      { id: '3', name: 'Chap. 2', parentId: 'p' },
      { id: '4', name: 'v1.2', parentId: 'p' }
    ];
    expect(nomLibre(noeuds, 'p', 'Cours.md')).toBe('Cours (3).md');
    expect(nomLibre(noeuds, 'p', 'Chap. 2')).toBe('Chap. 2 (2)');
    expect(nomLibre(noeuds, 'p', 'v1.2')).toBe('v1.2 (2)');
  });
});

