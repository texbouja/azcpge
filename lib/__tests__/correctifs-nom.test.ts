import { describe, expect, it, vi } from 'vitest';

vi.mock('@/db/client', () => ({ baseSis: () => ({}) }));
const { nomDuCorrectif } = await import('@/lib/sis/correctifs');

describe('le nom d’un calendrier de groupe', () => {
  it('une activité dont la série porte son nom : le nom, une fois (0.20.10)', () => {
    expect(nomDuCorrectif({ nom: 'MPSI', nature: 'ds', libelle: 'MPSI', classe: 'MPSI1' })).toBe('MPSI');
  });
  it('une activité d’une série nommée autrement : la série, puis le groupe', () => {
    expect(nomDuCorrectif({ nom: 'Novembre - MP Groupe 1', nature: 'concentration', libelle: 'Concentration de Novembre', classe: 'MP*' })).toBe('Concentration de Novembre Novembre - MP Groupe 1');
  });
  it('un groupe de colle : la classe, puis le groupe', () => {
    expect(nomDuCorrectif({ nom: 'G7', nature: 'colle', libelle: null, classe: 'MP1' })).toBe('MP1 G7');
  });
});
