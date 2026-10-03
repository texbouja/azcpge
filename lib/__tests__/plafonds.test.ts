import { describe, expect, it } from 'vitest';
import { plafondDe } from '@/lib/sis/plafonds';
import { plafondsAAligner } from '@/lib/taches/plafonds';
import { tailleDe, tailleSous } from '@/lib/sis/quota';

const p = { eleve: 500, enseignant: 1000 };
describe('les plafonds de Stalwart (0.10.4)', () => {
  it('suivent le rôle ou le statut ; le staff n’en a pas', () => {
    expect([plafondDe('eleve', p), plafondDe('tutor', p), plafondDe('enseignant', p), plafondDe('staff', p), plafondDe(null, p)]).toEqual([500, 1000, 1000, null, null]);
  });
  it('ne s’alignent que là où ils diffèrent, et jamais sur un groupe ni sur qui n’a pas de statut à plafond', () => {
    const comptes = [
      { id: 'a', name: 'el', '@type': 'User', quotas: { maxDiskQuota: 500 } },
      { id: 'b', name: 'el2', '@type': 'User', quotas: null },
      { id: 'c', name: 'prof', '@type': 'User', quotas: { maxDiskQuota: 500 } },
      { id: 'd', name: 'staff', '@type': 'User', quotas: null },
      { id: 'e', name: 'mpsi1', '@type': 'Group', quotas: null }
    ];
    const statuts = new Map([['el@c.ma', 'eleve'], ['el2@c.ma', 'eleve'], ['prof@c.ma', 'enseignant'], ['staff@c.ma', 'administration'], ['mpsi1@c.ma', 'eleve']]);
    expect(plafondsAAligner(comptes, statuts, 'c.ma', p)).toEqual([
      { id: 'b', name: 'el2', avant: null, apres: 500 },
      { id: 'c', name: 'prof', avant: 500, apres: 1000 }
    ]);
  });
});

describe('le quota du socle (0.10.4, lot 2)', () => {
  const n = (id: string, parentId: string | null, size?: number) => ({ id, name: id, parentId, blobId: size === undefined ? null : `b-${id}`, size });
  const noeuds = [
    n('profs', null),
    n('moi', 'profs'),
    n('maths', 'moi'),
    n('ds1.pdf', 'maths', 100),
    n('photo.jpg', 'moi', 20),
    n('autre', 'profs'),
    n('sien.pdf', 'autre', 999),
    n('communs', null),
    n('piece-espace.pdf', 'communs', 7),
    n('piece-d-un-autre.pdf', 'communs', 50)
  ];
  it('compte tous les fichiers d’un compte, pas les dossiers', () => {
    expect(tailleDe(noeuds)).toBe(100 + 20 + 999 + 7 + 50);
  });
  it('compte le dossier de la personne entier, et ses pièces d’espace, une fois chacune', () => {
    expect(tailleSous(noeuds, 'moi', ['piece-espace.pdf', 'ds1.pdf'])).toBe(127);
  });
  it('sans dossier, ne compte que ses pièces d’espace', () => {
    expect(tailleSous(noeuds, null, ['piece-espace.pdf'])).toBe(7);
    expect(tailleSous(noeuds, null)).toBe(0);
  });
});
