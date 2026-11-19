/**
 * **Un formulaire de restauration pour une période** (19 nov. 2026) — les
 * jours, leurs noms, le titre, la définition, la proposition tirée du modèle.
 */
import { describe, expect, it } from 'vitest';
import {
  decalerLHeure,
  definitionDeLaPeriode,
  heuresDeLaPeriode,
  jourDeLaSemaine,
  jourEnMots,
  joursDeLaPeriode,
  joursDuModele,
  periodeSuivante,
  premierJourDuModele,
  titreDeLaPeriode,
} from '@/lib/formulaires/periode';
import type { Definition } from '@/lib/formulaires/questions';

const repas = ['Petit-déjeuner', 'Déjeuner', 'Dîner'];
const jour = (name: string, title: string) => ({ type: 'checkbox', name, title, choices: repas });
// Le formulaire du 23 au 28 novembre, tel qu'il est en base.
const modele: Definition = {
  elements: [jour('lundi_23', 'Lundi 23 novembre'), jour('mardi_24', 'Mardi 24 novembre'), jour('mercredi_25', 'Mercredi 25 novembre'), jour('jeudi_26', 'Jeudi 26 novembre'), jour('vendredi_27', 'Vendredi 27 novembre'), jour('samedi_28', 'Samedi 28 novembre')],
};
const reglages = { ouvreLe: '2026-11-17T20:30', fermeLe: '2026-11-19T19:00' };

describe('les jours', () => {
  it('nomme les jours du calendrier', () => {
    expect(jourDeLaSemaine('2026-11-23')).toBe(1);
    expect(jourDeLaSemaine('2026-11-29')).toBe(0);
    expect(jourDeLaSemaine('1969-12-31')).toBe(3);
    expect(jourEnMots('2026-11-23')).toBe('Lundi 23 novembre');
    expect(jourEnMots('2027-01-01')).toBe('Vendredi 1 janvier');
  });

  it('retient les jours de la semaine choisis, bornes comprises', () => {
    expect(joursDeLaPeriode('2026-11-30', '2026-12-06', [1, 2, 3, 4, 5, 6])).toEqual(['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']);
    expect(joursDeLaPeriode('2026-11-30', '2026-12-06', [1, 3, 5])).toEqual(['2026-11-30', '2026-12-02', '2026-12-04']);
    expect(joursDeLaPeriode('2026-12-06', '2026-11-30', [1])).toEqual([]);
    expect(joursDeLaPeriode('2026-01-01', '2026-12-31', [1])).toEqual([]);
  });

  it('décale une heure murale, sans fuseau', () => {
    expect(decalerLHeure('2026-11-28T19:00', 7)).toBe('2026-12-05T19:00');
    expect(decalerLHeure('2026-12-29T07:00', 7)).toBe('2027-01-05T07:00');
    expect(decalerLHeure(null, 7)).toBeNull();
  });
});

describe('le titre', () => {
  it('dans un mois, à cheval sur deux, sur deux années, un seul jour', () => {
    expect(titreDeLaPeriode('2026-11-23', '2026-11-28')).toBe('Réservations du 23 au 28 novembre');
    expect(titreDeLaPeriode('2026-11-30', '2026-12-05')).toBe('Réservations du 30 novembre au 5 décembre');
    expect(titreDeLaPeriode('2026-12-28', '2027-01-02')).toBe('Réservations du 28 décembre 2026 au 2 janvier 2027');
    expect(titreDeLaPeriode('2026-11-30', '2026-11-30')).toBe('Réservations du lundi 30 novembre');
  });
});

describe('la définition d’une période', () => {
  it('une question par jour, à la manière du modèle', () => {
    const d = definitionDeLaPeriode(['2026-11-30', '2026-12-01'], { elements: [{ ...jour('lundi_23', 'Lundi 23 novembre'), isRequired: true }] });
    expect(d.elements).toEqual([
      { type: 'checkbox', name: 'lundi_30_11', title: 'Lundi 30 novembre', choices: repas, isRequired: true },
      { type: 'checkbox', name: 'mardi_01_12', title: 'Mardi 1 décembre', choices: repas, isRequired: true },
    ]);
  });

  it('sans modèle, les trois repas', () => {
    expect(definitionDeLaPeriode(['2026-11-30'], { elements: [] }).elements?.[0]).toMatchObject({ type: 'checkbox', choices: repas });
  });
});

describe('le modèle', () => {
  it('relit son premier jour, l’année la plus proche', () => {
    expect(premierJourDuModele(modele, '2026-11-19T19:00')).toBe('2026-11-23');
    expect(premierJourDuModele({ elements: [jour('lundi_4', 'Lundi 4 janvier')] }, '2026-12-30T19:00')).toBe('2027-01-04');
    expect(premierJourDuModele({ elements: [jour('x', 'Sans date')] }, '2026-11-19')).toBeNull();
  });

  it('relit ses jours de la semaine', () => {
    expect(joursDuModele(modele)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(joursDuModele({ elements: [jour('j', 'Jeudi 19 novembre'), jour('v', 'Vendredi 20 novembre')] })).toEqual([4, 5]);
  });

  it('propose la semaine suivante, ses heures décalées d’autant', () => {
    expect(periodeSuivante(modele, reglages)).toEqual({ du: '2026-11-30', au: '2026-12-05', jours: [1, 2, 3, 4, 5, 6], ouvreLe: '2026-11-24T20:30', fermeLe: '2026-11-26T19:00' });
  });

  it('les heures d’une autre période suivent son premier jour', () => {
    expect(heuresDeLaPeriode(modele, reglages, '2026-12-07')).toEqual({ ouvreLe: '2026-12-01T20:30', fermeLe: '2026-12-03T19:00' });
  });
});
