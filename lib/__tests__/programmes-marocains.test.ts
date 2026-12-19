import { describe, expect, it } from 'vitest';
import { descriptionDeLaFiche, lesProgrammesMarocains } from '@/lib/lms/programmes-marocains';

const d = (id: string, name: string, parentId: string | null) => ({ id, name, parentId });
const f = (id: string, name: string, parentId: string) => ({ id, name, parentId, blobId: `b-${id}`, type: 'application/octet-stream' });
const textes: Record<string, string> = { 'b-fi': '---\ndescription: Compréhension, expression et traduction.\n---\n' };
const texteDe = async (n: { blobId?: string | null }) => textes[n.blobId ?? ''] ?? '';

describe('lesProgrammesMarocains', () => {
  const noeuds = [
    d('r', 'Programmes', null),
    d('mp', 'MP', 'r'),
    f('x', 'Mathématiques — MP.md', 'mp'),
    d('ma', 'Maroc', 'r'),
    d('ang', 'Anglais', 'ma'),
    d('ang1', 'MPSI', 'ang'),
    f('a1', 'Impression.pdf', 'ang1'),
    f('a2', 'Écran.pdf', 'ang1'),
    f('fi', 'Programme.md', 'ang1'),
    d('mat', 'Mathématiques', 'ma'),
    d('mat2', 'MP', 'mat'),
    f('m1', 'Impression.pdf', 'mat2'),
    d('mat1', 'MPSI', 'mat'),
    f('m2', 'Impression.pdf', 'mat1'),
    f('m3', 'notes.txt', 'mat1'),
    d('vide', 'PCSI', 'mat'),
    f('p1', 'Impression.pdf', 'vide'),
  ];

  it('une carte par dossier de classe, rangée par année puis par matière', async () => {
    const p = await lesProgrammesMarocains('r', noeuds, texteDe);
    expect(p.map((x) => [x.id, x.niveau])).toEqual([
      ['mathematiques-mpsi', 1],
      ['anglais-mpsi', 1],
      ['mathematiques-mp', 2],
    ]);
  });

  it('ses PDF seuls, Écran avant Impression, lus comme des PDF ; la description de sa fiche', async () => {
    const [math, ang] = await lesProgrammesMarocains('r', noeuds, texteDe);
    expect(ang.fichiers.map((x) => x.nom)).toEqual(['Écran.pdf', 'Impression.pdf']);
    expect(ang.fichiers[0]).toMatchObject({ noeud: 'a2', blobId: 'b-a2', type: 'application/pdf' });
    expect(ang.description).toBe('Compréhension, expression et traduction.');
    expect(math.description).toBeNull();
  });

  it('sans dossier Maroc, rien', async () => {
    expect(await lesProgrammesMarocains('r', noeuds.filter((n) => n.id !== 'ma'), texteDe)).toEqual([]);
  });

  it('une fiche sans description n’en donne pas', () => {
    expect(descriptionDeLaFiche('---\ntitre: x\n---\ncorps')).toBeNull();
    expect(descriptionDeLaFiche('sans en-tête')).toBeNull();
    expect(descriptionDeLaFiche('---\ndescription: "Python, traitement d’images. Commun aux MPSI, PCSI et TSI."\n---\n')).toBe('Python, traitement d’images. Commun aux MPSI, PCSI et TSI.');
  });
});
