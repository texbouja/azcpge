import { describe, expect, it } from 'vitest';
import { composerLaSemaine, type EvenementDuProf, type SeanceDuProf } from '@/lib/sis/ma-semaine';

const seance = (plus: Partial<SeanceDuProf> = {}): SeanceDuProf => ({
  type: 'cours',
  debut: '2026-09-29 10:00:00',
  fin: '2026-09-29 12:00:00',
  matiere: 'Maths',
  classe: 'MP2',
  groupe: null,
  salle: 'Salle MP 2',
  periodeId: null,
  libellePeriode: null,
  remplace: false,
  ...plus
});

const evenement = (plus: Partial<EvenementDuProf> = {}): EvenementDuProf => ({
  id: 'p1',
  type: 'devoir',
  libelle: 'DS 2',
  debutLe: '2026-10-03',
  finLe: '2026-10-03',
  heureDebut: '08:00',
  heureFin: '12:00',
  matiere: 'Maths',
  classes: ['MP2'],
  groupes: [],
  salle: null,
  ...plus
});

describe('ma semaine', () => {
  it('sept jours, du lundi au dimanche, triés par heure', () => {
    const s = composerLaSemaine('2026-09-28', [seance(), seance({ debut: '2026-09-29 08:00:00', fin: '2026-09-29 10:00:00' })], []);
    expect(s.map((j) => j.jour)).toEqual(['2026-09-28', '2026-09-29', '2026-09-30', '2026-10-01', '2026-10-02', '2026-10-03', '2026-10-04']);
    expect(s[1].interventions.map((i) => i.debut)).toEqual(['08:00', '10:00']);
  });

  it('une colle porte son groupe', () => {
    const s = composerLaSemaine('2026-09-28', [seance({ type: 'colle', classe: 'MP*', groupe: 'G10', debut: '2026-09-30 12:00:00', fin: '2026-09-30 13:00:00' })], []);
    expect(s[2].interventions[0]).toMatchObject({ nature: 'colle', classes: ['MP*'], groupe: 'G10', debut: '12:00', fin: '13:00' });
  });

  it('un DS planifié vient de l’Agenda ; descendu, il ne compte qu’une fois', () => {
    expect(composerLaSemaine('2026-09-28', [], [evenement()])[5].interventions).toHaveLength(1);
    const descendu = composerLaSemaine(
      '2026-09-28',
      [seance({ type: 'devoir', periodeId: 'p1', debut: '2026-10-03 08:00:00', fin: '2026-10-03 12:00:00' })],
      [evenement()]
    );
    expect(descendu[5].interventions).toHaveLength(1);
  });

  it('un rattrapage nomme ses groupes', () => {
    const s = composerLaSemaine('2026-09-28', [], [evenement({ type: 'colle', groupes: ['G3', 'G4'], debutLe: '2026-10-01', finLe: '2026-10-01', heureDebut: '17:00', heureFin: '18:00' })]);
    expect(s[3].interventions[0]).toMatchObject({ nature: 'colle', groupe: 'G3, G4', debut: '17:00' });
  });

  it('un événement de plusieurs jours paraît chaque jour de la semaine qu’il couvre, et pas au-delà', () => {
    const s = composerLaSemaine('2026-09-28', [], [evenement({ type: 'conseil', debutLe: '2026-09-25', finLe: '2026-09-29' })]);
    expect(s.map((j) => j.interventions.length)).toEqual([1, 1, 0, 0, 0, 0, 0]);
  });

  it('une séance hors de la semaine ne paraît pas', () => {
    expect(composerLaSemaine('2026-09-28', [seance({ debut: '2026-10-06 08:00:00' })], []).every((j) => j.interventions.length === 0)).toBe(true);
  });
});
