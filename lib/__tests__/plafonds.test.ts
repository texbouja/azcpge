import { describe, expect, it } from 'vitest';
import { plafondDe } from '@/lib/sis/plafonds';
import { plafondsAAligner } from '@/lib/taches/plafonds';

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
