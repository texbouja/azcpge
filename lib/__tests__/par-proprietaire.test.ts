import { describe, expect, it } from 'vitest';
import { nomDuProprietaire, proprietaireDe, rangerParProprietaire } from '@/lib/files/par-proprietaire';
import type { FileNode } from '@/lib/jmap/types';

const n = (id: string, parentId: string | null, blobId: string | null = null) => ({ id, parentId, name: id, type: blobId ? 'text/plain' : 'd', blobId, size: 0, created: '', modified: '' }) as FileNode;

describe('rangerParProprietaire', () => {
  it('les racines du compte passent sous le dossier de leur propriétaire ; le reste garde son parent', () => {
    const r = rangerParProprietaire('A', 'mme.x@centre', false, [n('A:d', 'A:cache'), n('A:f', null, 'b'), n('A:e', 'A:d')]);
    expect(r[0]).toMatchObject({ id: 'A:~', parentId: null, name: 'mme_x', accountName: 'mme.x@centre' });
    expect(r[0].myRights?.mayAddChildren).toBe(false);
    expect(r.find((x) => x.id === 'A:d')?.parentId).toBe(proprietaireDe('A'));
    expect(r.find((x) => x.id === 'A:f')?.parentId).toBe('A:~');
    expect(r.find((x) => x.id === 'A:e')?.parentId).toBe('A:d');
  });

  it('un compte sans rien ne fait pas de dossier', () => {
    expect(rangerParProprietaire('A', 'x', false, [])).toEqual([]);
  });

  it('le Drive du centre s’appelle centre ; un nom sans point ni espace', () => {
    expect(nomDuProprietaire('lms@centre', true)).toBe('centre');
    expect(nomDuProprietaire('ait el.haj@centre', false)).toBe('ait_el_haj');
  });
});
