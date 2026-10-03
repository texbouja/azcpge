import { describe, expect, it } from 'vitest';
import { lireLesFiltres, retenu, type CritereDeRapport } from '@/lib/sis/rapports-direction';

describe('le filtre des rapports de la direction (0.22.2)', () => {
  const valeurs: Record<CritereDeRapport, string[]> = { matiere: ['Mathématiques'], niveau: ['MPSI'], classe: ['MPSI1'], colleur: ['A. B'], eleve: ['C. D'] };
  const de = (c: CritereDeRapport) => valeurs[c];
  it('sans filtre, tout passe', () => expect(retenu(de, [])).toBe(true));
  it('deux valeurs d’un même critère s’additionnent', () =>
    expect(retenu(de, [{ critere: 'classe', valeur: 'MPSI2' }, { critere: 'classe', valeur: 'MPSI1' }])).toBe(true));
  it('deux critères différents se cumulent', () =>
    expect(retenu(de, [{ critere: 'classe', valeur: 'MPSI1' }, { critere: 'matiere', valeur: 'Physique' }])).toBe(false));
  it('l’adresse se lit, un critère inconnu s’ignore, la valeur garde ses deux-points', () =>
    expect(lireLesFiltres(['classe:MPSI1', 'role:admin', 'eleve:x:y', 'sans'])).toEqual([
      { critere: 'classe', valeur: 'MPSI1' },
      { critere: 'eleve', valeur: 'x:y' }
    ]));
});
