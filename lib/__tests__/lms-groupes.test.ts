import { describe, expect, it } from 'vitest';
import {
  anneeDeRentree,
  appartenancesVoulues,
  groupeDeNiveau,
  groupeDePromotion,
  groupeMatiereNiveau,
  groupesDeLaPersonne,
  groupesTenus,
  partieLocale
} from '@/lib/lms/groupes';

describe('LMS — les noms des groupes', () => {
  it('prend l’année de rentrée', () => {
    expect(anneeDeRentree('2026-2027')).toBe('2026');
    expect(() => anneeDeRentree('rentrée')).toThrow();
  });

  it('écrit une partie locale sans accent ni signe', () => {
    expect(partieLocale('Éco-Droit')).toBe('eco-droit');
    expect(partieLocale('Sciences de l’ingénieur')).toBe('sciences-de-l-ingenieur');
    expect(partieLocale('MP*')).toBe('mp');
  });

  it('distingue la promotion du niveau, même pour une classe seule de son niveau', () => {
    expect(groupeDePromotion('mpsi1', '2026-2027')).toBe('mpsi1-2026');
    expect(groupeDeNiveau('MPSI', '2026-2027')).toBe('mpsi2026');
    expect(groupeDePromotion('ecs1', '2026-2027')).toBe('ecs1-2026');
    expect(groupeDeNiveau('ECS1', '2026-2027')).toBe('ecs12026');
  });

  it('nomme la matière à son niveau par son nom court', () => {
    expect(groupeMatiereNiveau('Maths', 'MPSI')).toBe('maths-mpsi');
    expect(groupeMatiereNiveau('Éco-Droit', 'ECS2')).toBe('eco-droit-ecs2');
  });
});

describe('LMS — qui est de quel groupe', () => {
  const mpsi1 = { annee: '2025-2026', niveau: 'MPSI', adresseGroupe: 'mpsi1' };
  const mp2 = { annee: '2026-2027', niveau: 'MP', adresseGroupe: 'mp2' };

  it('un élève garde ses promotions passées, et sa seule classe de l’année', () => {
    const g = groupesDeLaPersonne({ inscriptions: [mpsi1, mp2], enseignements: [] }, '2026-2027');
    expect(g.classe).toBe('mp2');
    expect(g.lms.sort()).toEqual(['mp2-2026', 'mp2026', 'mpsi1-2025', 'mpsi2025']);
  });

  it('un professeur entre dans ses matières de l’année, et dans profs', () => {
    const g = groupesDeLaPersonne(
      {
        inscriptions: [],
        enseignements: [
          { annee: '2026-2027', niveau: 'MP', matiereNomCourt: 'Maths' },
          { annee: '2026-2027', niveau: 'MP', matiereNomCourt: 'Maths' },
          { annee: '2025-2026', niveau: 'MPSI', matiereNomCourt: 'Maths' }
        ]
      },
      '2026-2027'
    );
    expect(g.classe).toBeNull();
    expect(g.lms.sort()).toEqual(['maths-mp', 'profs']);
  });

  it('un professeur sans charge cette année n’est plus dans profs', () => {
    const g = groupesDeLaPersonne(
      { inscriptions: [], enseignements: [{ annee: '2025-2026', niveau: 'MP', matiereNomCourt: 'Maths' }] },
      '2026-2027'
    );
    expect(g.lms).toEqual([]);
  });

  it('la direction entre dans direction', () => {
    const g = groupesDeLaPersonne({ inscriptions: [], enseignements: [], fonction: 'superStaff' }, '2026-2027');
    expect(g.lms).toEqual(['direction']);
  });
});

describe('LMS — les appartenances à écrire', () => {
  const tenus = groupesTenus(
    [{ annee: '2026-2027', niveau: 'MP', adresseGroupe: 'mp2' }],
    ['Maths'],
    ['MP']
  );
  const noms: Record<string, string> = { a: 'mp2', b: 'maths-mp', c: 'lms', d: 'profs' };

  it('garde ce que le SIS ne tient pas, remplace ce qu’il tient', () => {
    expect(appartenancesVoulues(['a', 'b', 'c'], (id) => noms[id], tenus, ['d']).sort()).toEqual(['c', 'd']);
  });

  it('garde un identifiant qu’il ne sait pas nommer', () => {
    expect(appartenancesVoulues(['z'], (id) => noms[id], tenus, []).sort()).toEqual(['z']);
  });

  it('tient les groupes de classe, de promotion, de niveau, de matière, profs et direction', () => {
    expect([...tenus].sort()).toEqual(['direction', 'maths-mp', 'mp2', 'mp2-2026', 'mp2026', 'profs']);
  });
});
