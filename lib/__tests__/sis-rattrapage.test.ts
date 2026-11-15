import { describe, expect, it } from 'vitest';
import { avisDeRattrapage, jourEnLettres, lireLaFaceColle, manqueAPublier } from '@/lib/sis/rattrapage';

describe('le rattrapage de colle', () => {
  it('lit les groupes conformés, sans doublon, et la salle telle qu’écrite', () => {
    expect(lireLaFaceColle({ groupes: ['g 3', 'G3', 'G10', ''], colleurId: ' p1 ', salle: ' Salle MP* ' })).toEqual({
      ok: true,
      face: { groupes: ['G3', 'G10'], colleurId: 'p1', salle: 'Salle MP*' }
    });
  });

  it('se programme incomplet', () => {
    expect(lireLaFaceColle({})).toEqual({ ok: true, face: { groupes: [], colleurId: null, salle: null } });
  });

  it('refuse un nom de groupe trop long', () => {
    expect(lireLaFaceColle({ groupes: ['G'.repeat(21)] })).toMatchObject({ ok: false, champs: ['groupes'] });
  });

  const pret = {
    classeIds: ['c1'],
    groupes: ['G3'],
    matiereId: 'mathematiques',
    colleurId: 'p1',
    salle: null,
    debutLe: '2026-11-19',
    finLe: '2026-11-19'
  };

  it('se publie prêt : une classe, un groupe au moins, matière, colleur, un seul jour', () => {
    expect(manqueAPublier(pret)).toEqual([]);
  });

  it('dit ce qui manque, champ par champ', () => {
    expect(
      manqueAPublier({ ...pret, classeIds: ['c1'], groupes: [], matiereId: null, colleurId: null, finLe: '2026-11-20' })
    ).toEqual(['groupes', 'matiereId', 'colleurId', 'finLe']);
    expect(manqueAPublier({ ...pret, classeIds: [] })).toEqual(['classeIds']);
  });

  it('plusieurs classes : des élèves nommés, jamais des groupes G (15 nov. 2026)', () => {
    expect(manqueAPublier({ ...pret, classeIds: ['c1', 'c2'], groupes: [], eleves: ['e1', 'e2'] })).toEqual([]);
    expect(manqueAPublier({ ...pret, classeIds: ['c1', 'c2'] })).toEqual(['classeIds']);
  });
});

describe('l’avis de rattrapage', () => {
  it('écrit le jour en toutes lettres, sans fuseau', () => {
    expect(jourEnLettres('2026-11-19')).toBe('jeudi 19 novembre 2026');
    expect(jourEnLettres('2027-02-01')).toBe('lundi 1 février 2027');
  });

  it('dit matière, colleur, jour, heure, salle, classe, groupes', () => {
    const { sujet, corps } = avisDeRattrapage({
      matiere: 'Mathématiques',
      classe: 'MP*',
      groupes: ['G3', 'G4'],
      colleur: 'TAIBI Mimoun',
      jour: '2026-11-19',
      heureDebut: '12:00',
      heureFin: '13:00',
      salle: null
    });
    expect(sujet).toBe('Colle de rattrapage — Mathématiques, jeudi 19 novembre 2026, 12:00');
    expect(corps).toContain('Colleur : TAIBI Mimoun');
    expect(corps).toContain('Salle : à définir');
    expect(corps).toContain('Groupes : G3, G4');
  });
});
