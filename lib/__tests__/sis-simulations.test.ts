import { describe, expect, it } from 'vitest';
import { echeanceDuProgramme, horaireDuCreneau, lireLaCarte } from '@/lib/sis/simulations';

describe('les simulations — les heures', () => {
  it('le programme d’une semaine est dû le samedi 14 h qui la précède', () => {
    expect(echeanceDuProgramme('2026-10-12')).toBe('2026-10-10 14:00');
  });

  it('un créneau se date dans sa semaine, et dure une heure', () => {
    expect(horaireDuCreneau('2026-10-12', 4, '14:00')).toEqual({ debut: '2026-10-15 14:00:00', fin: '2026-10-15 15:00:00' });
  });
});

describe('lireLaCarte', () => {
  it('lit une carte, refuse un jour ou une heure impossible', () => {
    const carte = { enseignantId: 'p', matiereId: 'm', creneaux: [{ jour: 2, debut: '10:00', salle: ' B1 ' }] };
    expect(lireLaCarte(carte)).toEqual({ ligneId: null, enseignantId: 'p', matiereId: 'm', creneaux: [{ id: null, jour: 2, debut: '10:00', salle: 'B1' }] });
    expect(lireLaCarte({ ...carte, creneaux: [{ jour: 8, debut: '10:00' }] })).toBeNull();
    expect(lireLaCarte({ ...carte, creneaux: [{ jour: 2, debut: '25:00' }] })).toBeNull();
    expect(lireLaCarte({ ...carte, enseignantId: '' })).toBeNull();
  });
});
