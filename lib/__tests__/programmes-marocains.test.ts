import { describe, expect, it } from 'vitest';
import { lesProgrammesMarocains } from '@/lib/lms/programmes-marocains';

const d = (id: string, name: string, parentId: string | null) => ({ id, name, parentId });
const f = (id: string, name: string, parentId: string) => ({ id, name, parentId, blobId: `b-${id}`, type: 'application/octet-stream' });

describe('lesProgrammesMarocains', () => {
  const noeuds = [
    d('r', 'Programmes', null),
    d('mp', 'MP', 'r'),
    f('x', 'Mathématiques — MP.md', 'mp'),
    d('ma', 'Maroc', 'r'),
    d('ang', 'Anglais', 'ma'),
    d('ang1', 'MPSI', 'ang'),
    f('a1', 'Écran.pdf', 'ang1'),
    f('a2', 'A4.pdf', 'ang1'),
    d('mat', 'Mathématiques', 'ma'),
    d('mat2', 'MP', 'mat'),
    f('m1', 'A4.pdf', 'mat2'),
    d('mat1', 'MPSI', 'mat'),
    f('m2', 'A4.pdf', 'mat1'),
    f('m3', 'notes.txt', 'mat1'),
    d('vide', 'PCSI', 'mat'),
    f('p1', 'A4.pdf', 'vide'),
  ];

  it('une carte par dossier de classe, rangée par année puis par matière', () => {
    const p = lesProgrammesMarocains('r', noeuds);
    expect(p.map((x) => [x.id, x.niveau])).toEqual([
      ['mathematiques-mpsi', 1],
      ['anglais-mpsi', 1],
      ['mathematiques-mp', 2],
    ]);
  });

  it('ses PDF seuls, A4 avant Écran, lus comme des PDF', () => {
    const [, ang] = lesProgrammesMarocains('r', noeuds);
    expect(ang.fichiers.map((x) => x.nom)).toEqual(['A4.pdf', 'Écran.pdf']);
    expect(ang.fichiers[0]).toMatchObject({ noeud: 'a2', blobId: 'b-a2', type: 'application/pdf' });
    expect(lesProgrammesMarocains('r', noeuds)[0].fichiers.map((x) => x.nom)).toEqual(['A4.pdf']);
  });

  it('sans dossier Maroc, rien', () => {
    expect(lesProgrammesMarocains('r', noeuds.filter((n) => n.id !== 'ma'))).toEqual([]);
  });
});
