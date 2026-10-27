import { describe, expect, it } from 'vitest';
import { calculerLaClasse, chevauchements, type RegleACalculer, type SeanceEnBase } from '@/lib/sis/temps-calcul';

// Une règle du lundi 8–10 h, quatre semaines : 2, 9, 16, 23 nov.
const regle = (r: Partial<RegleACalculer> = {}): RegleACalculer => ({
  id: 'r',
  type: 'cours',
  matiereId: 'maths',
  cohorteId: null,
  salle: 'B1',
  debutLe: '2026-11-02',
  heureDebut: '08:00',
  heureFin: '10:00',
  rrule: 'FREQ=WEEKLY;BYDAY=MO;UNTIL=20261123',
  exdates: null,
  periodesSpeciales: false,
  ...r
});
const enBase = (jour: string, s: Partial<SeanceEnBase> = {}): SeanceEnBase => ({
  id: `s-${jour}`,
  regleId: 'r',
  debut: `${jour} 08:00:00`,
  fin: `${jour} 10:00:00`,
  salle: 'B1',
  matiereId: 'maths',
  type: 'cours',
  cohorteId: null,
  aServi: false,
  ...s
});
const vide = { speciales: [], remplacantes: [], enBase: [] };

describe('l’emploi du temps d’un seul calcul (0.03.2)', () => {
  it('une règle neuve pose ses quatre lundis', () => {
    expect(calculerLaClasse({ ...vide, regles: [regle()] }).aPoser.map((s) => s.debut.slice(0, 10))).toEqual(['2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23']);
  });

  it('rien ne bouge quand tout est déjà là : mêmes séances, mêmes identifiants', () => {
    const e = calculerLaClasse({ ...vide, regles: [regle()], enBase: ['2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23'].map((j) => enBase(j)) });
    expect(e).toEqual({ aPoser: [], aRetirer: [], aCorriger: [], gardees: 0, preservees: 0 });
  });

  it('pas de cours pendant une période spéciale, sauf règle qui l’accepte', () => {
    const speciales = [{ debutLe: '2026-11-09', finLe: '2026-11-15', heureDebut: '00:00', heureFin: '23:59' }];
    const enPlace = ['2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23'].map((j) => enBase(j));
    expect(calculerLaClasse({ ...vide, speciales, regles: [regle()], enBase: enPlace }).aRetirer).toEqual(['s-2026-11-09']);
    expect(calculerLaClasse({ ...vide, speciales, regles: [regle({ periodesSpeciales: true })], enBase: enPlace }).aRetirer).toEqual([]);
  });

  it('une période qui remplace prend le créneau sur ses heures seulement', () => {
    const remplacantes = [{ debutLe: '2026-11-16', finLe: '2026-11-16', heureDebut: '09:00', heureFin: '12:00' }];
    const e = calculerLaClasse({ ...vide, remplacantes, regles: [regle(), regle({ id: 'apm', heureDebut: '14:00', heureFin: '16:00' })] });
    expect(e.aPoser.filter((s) => s.debut.startsWith('2026-11-16')).map((s) => s.regleId)).toEqual(['apm']);
  });

  it('ce qui a servi reste, et son jour ne se repeuple pas', () => {
    const e = calculerLaClasse({ ...vide, regles: [regle({ heureDebut: '10:00', heureFin: '12:00' })], enBase: [enBase('2026-11-02', { aServi: true })] });
    expect(e.gardees).toBe(1);
    expect(e.aPoser.map((s) => s.debut.slice(0, 10))).not.toContain('2026-11-02');
    expect(e.aRetirer).toEqual([]);
  });

  it('une séance qui a servi, que le geste aurait retirée, se compte comme préservée', () => {
    const appelee = enBase('2026-11-09', { aServi: true });
    const e = calculerLaClasse({ ...vide, regles: [regle({ rrule: 'FREQ=WEEKLY;BYDAY=MO;UNTIL=20261102' })], enBase: [enBase('2026-11-02'), appelee] });
    expect(e.aRetirer).toEqual([]);
    expect(e.preservees).toBe(1);
  });

  it('une orpheline détachée sur le créneau garde son jour (le 7 sept. de MP1)', () => {
    const orpheline = enBase('2026-11-02', { id: 'o', regleId: null, aServi: true, debut: '2026-11-02 08:00:00', fin: '2026-11-02 12:00:00' });
    expect(calculerLaClasse({ ...vide, regles: [regle()], enBase: [orpheline] }).aPoser.map((s) => s.debut.slice(0, 10))).not.toContain('2026-11-02');
  });

  it('une heure corrigée se corrige sur place, sans changer d’identifiant', () => {
    const e = calculerLaClasse({ ...vide, regles: [regle({ heureDebut: '09:00', heureFin: '11:00', rrule: 'FREQ=WEEKLY;BYDAY=MO;UNTIL=20261102' })], enBase: [enBase('2026-11-02')] });
    expect(e.aCorriger).toEqual([{ id: 's-2026-11-02', debut: '2026-11-02 09:00:00', fin: '2026-11-02 11:00:00', salle: 'B1', matiereId: 'maths', type: 'cours', cohorteId: null, remplacantId: null }]);
  });

  it('une série raccourcie retire ce qui n’est plus voulu — l’aperçu le dira', () => {
    const e = calculerLaClasse({ ...vide, regles: [regle({ rrule: 'FREQ=WEEKLY;BYDAY=MO;UNTIL=20261102' })], enBase: ['2026-11-02', '2026-11-09'].map((j) => enBase(j)) });
    expect(e.aRetirer).toEqual(['s-2026-11-09']);
  });
});

describe('un geste ne calcule que ce qu’il désigne', () => {
  const speciales = [{ debutLe: '2026-11-16', finLe: '2026-11-22', heureDebut: '00:00', heureFin: '23:59' }];
  const enPlace = ['2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23'].map((j) => enBase(j));

  it('une règle entre deux dates ne touche pas une vacance hors de ces dates', () => {
    const e = calculerLaClasse({ ...vide, speciales, regles: [regle({ exdates: '2026-11-09' })], enBase: enPlace }, { regleIds: ['r'], du: '2026-11-09', au: '2026-11-15' });
    expect(e.aRetirer).toEqual(['s-2026-11-09']);
  });

  it('une autre règle de la classe n’est pas regardée', () => {
    const e = calculerLaClasse({ ...vide, speciales, regles: [regle()], enBase: enPlace }, { regleIds: ['autre'] });
    expect(e).toEqual({ aPoser: [], aRetirer: [], aCorriger: [], gardees: 0, preservees: 0 });
  });

  it('sans portée, toute l’année se remet en règle', () => {
    expect(calculerLaClasse({ ...vide, speciales, regles: [regle()], enBase: enPlace }).aRetirer).toEqual(['s-2026-11-16']);
  });
});

describe('les chevauchements', () => {
  it('deux règles sur le même créneau, pour la classe entière', () => {
    const c = chevauchements([
      { regleId: 'tipe', debut: '2026-11-02 14:00:00', fin: '2026-11-02 16:00:00', cohorteId: null },
      { regleId: 'fr', debut: '2026-11-02 14:00:00', fin: '2026-11-02 16:00:00', cohorteId: null },
      { regleId: 'tipe', debut: '2026-11-09 14:00:00', fin: '2026-11-09 16:00:00', cohorteId: null },
      { regleId: 'fr', debut: '2026-11-09 14:00:00', fin: '2026-11-09 16:00:00', cohorteId: null }
    ]);
    expect(c).toEqual([{ a: 'fr', b: 'tipe', nombre: 2, premier: '2026-11-02' }]);
  });

  it('deux groupes différents d’un TP ne se chevauchent pas', () => {
    expect(
      chevauchements([
        { regleId: 'g1', debut: '2026-11-02 14:00:00', fin: '2026-11-02 16:00:00', cohorteId: 'G1' },
        { regleId: 'g2', debut: '2026-11-02 14:00:00', fin: '2026-11-02 16:00:00', cohorteId: 'G2' }
      ])
    ).toEqual([]);
  });
});

describe('l’intervenant d’une préparation (0.03.6)', () => {
  const jours = ['2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23'];

  it('ses séances le portent, posées comme corrigées', () => {
    const r = regle({ type: 'preparation', intervenantId: 'p-autre' });
    expect(calculerLaClasse({ ...vide, regles: [r] }).aPoser.every((s) => s.remplacantId === 'p-autre')).toBe(true);
    const e = calculerLaClasse({ ...vide, regles: [r], enBase: jours.map((j) => enBase(j)) });
    expect(e.aCorriger.map((c) => c.remplacantId)).toEqual(['p-autre', 'p-autre', 'p-autre', 'p-autre']);
  });

  it('le retirer rend les séances au professeur du cours ; ce qui a servi ne bouge pas', () => {
    const e = calculerLaClasse({ ...vide, regles: [regle()], enBase: jours.map((j, i) => enBase(j, { remplacantId: 'p-autre', aServi: i === 0 })) });
    expect(e.aCorriger.map((c) => [c.id, c.remplacantId])).toEqual(jours.slice(1).map((j) => [`s-${j}`, null]));
    expect(e.gardees).toBe(1);
  });
});
