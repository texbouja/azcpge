import { describe, expect, it, vi } from 'vitest';

vi.mock('@/db/client', () => ({ baseSis: vi.fn() }));
vi.mock('@/lib/stalwart/credentials', () => ({ getStalwartCredentials: vi.fn() }));

import { cheminDe, type FichiersMontres } from '@/lib/files/montres';
import { fichiersAImporter, lireLesFormats } from '@/lib/files/a-importer';

const f: FichiersMontres = {
  compte: 'moi',
  comptes: new Map([['dir', 'direction']]),
  noeuds: [
    { id: 'd1', name: 'Scolarité', parentId: null },
    { id: 'x1', name: 'colloscope.xlsx', parentId: 'd1', blobId: 'b1', size: 900, modified: '2026-10-01T10:00:00Z' },
    { id: 'x2', name: 'rentrée.XLSX', parentId: null, blobId: 'b2', size: 500, modified: '2026-10-10T10:00:00Z' },
    { id: 'c1', name: 'notes.csv', parentId: 'd1', blobId: 'b3', size: 40, modified: '2026-09-01T10:00:00Z' },
    { id: 'm1', name: 'cours.md', parentId: null, blobId: 'b4', size: 10, modified: '2026-10-11T10:00:00Z' },
    { id: 'v1', name: 'vide.xlsx', parentId: null },
    { id: 'dir:p1', name: 'groupes.xlsx', parentId: null, blobId: 'b5', size: 700, modified: '2026-10-05T10:00:00Z' },
    { id: 'dir:d2', name: 'Inscriptions', parentId: null },
    { id: 'dir:p2', name: 'liste.csv', parentId: 'dir:d2', blobId: 'b6', size: 70, modified: null },
    { id: 'o1', name: 'orphelin.xlsx', parentId: 'perdu', blobId: 'b7', size: 1 },
    // Un sous-dossier partagé sans ses parents (0.32.10) : `dir:cache` n'est pas lisible.
    { id: 'dir:d3', name: 'Algèbre', parentId: 'dir:cache' },
    { id: 'dir:d4', name: 'Chapitre 2', parentId: 'dir:d3' },
    { id: 'b1', name: 'Boucle A', parentId: 'b2' },
    { id: 'b2', name: 'Boucle B', parentId: 'b1' }
  ]
};

describe('cheminDe', () => {
  it('la racine propre, un sous-dossier', () => {
    expect(cheminDe(f, null)).toBe('');
    expect(cheminDe(f, 'd1')).toBe('Scolarité');
  });

  it('un compte partagé : sous Partagés, à sa racine même', () => {
    expect(cheminDe(f, 'dir:d2')).toBe('Partagés/direction/Inscriptions');
    expect(cheminDe(f, null, 'dir')).toBe('Partagés/direction');
  });

  it('une lignée perdue, chez soi, ne se montre pas', () => {
    expect(cheminDe(f, 'perdu')).toBeNull();
  });

  it('un partage sans ses parents est une racine du partage, comme dans Files', () => {
    expect(cheminDe(f, 'dir:d3')).toBe('Partagés/direction/Algèbre');
    expect(cheminDe(f, 'dir:d4')).toBe('Partagés/direction/Algèbre/Chapitre 2');
    // Un fichier partagé seul : son dossier n'est pas lisible.
    expect(cheminDe(f, 'dir:cache')).toBe('Partagés/direction');
  });

  it('une lignée qui boucle ne se montre pas', () => {
    expect(cheminDe(f, 'b1')).toBeNull();
  });
});

describe('fichiersAImporter', () => {
  it('les classeurs, le plus récent en tête, partagés compris', () => {
    expect(fichiersAImporter(f, ['xlsx']).map((x) => [x.id, x.chemin])).toEqual([
      ['x2', ''],
      ['dir:p1', 'Partagés/direction'],
      ['x1', 'Scolarité']
    ]);
  });

  it('plusieurs formats ; sans date, en dernier', () => {
    expect(fichiersAImporter(f, ['xlsx', 'csv']).map((x) => x.id)).toEqual(['x2', 'dir:p1', 'x1', 'c1', 'dir:p2']);
  });

  it('ni dossier, ni nœud sans contenu, ni autre format', () => {
    const ids = fichiersAImporter(f, ['xlsx', 'csv']).map((x) => x.id);
    expect(ids).not.toContain('v1');
    expect(ids).not.toContain('m1');
    expect(ids).not.toContain('o1');
  });
});

describe('lireLesFormats', () => {
  it('ne retient que les formats d’import', () => {
    expect(lireLesFormats('.XLSX, csv,exe')).toEqual(['xlsx', 'csv']);
    expect(lireLesFormats(null)).toEqual([]);
    // Les pièces d'une publication (0.13.4) : un PDF, une image, un document de bureau ; jamais n'importe quoi.
    // Le Markdown s'y ajoute (0.32.13) : il ne se joint pas, il se lie *Sur site*.
    expect(lireLesFormats('pdf,png,docx,pptx,exe,html,md')).toEqual(['pdf', 'png', 'docx', 'pptx', 'md']);
  });
});
