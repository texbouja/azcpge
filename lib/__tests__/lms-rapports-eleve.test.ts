import { describe, expect, it } from 'vitest';
import { visibilite } from '@/lib/lms/rapports-eleve';

describe('ce que l’élève lit de son rapport (0.22.2)', () => {
  const parti = new Date('2026-10-03T12:00:00Z');
  it('rien tant que le colleur n’a pas publié', () => {
    expect(visibilite({ publie: false, enonceALEcran: true, rapportEnvoyeLe: null })).toEqual({ rapport: false, enonce: false });
  });
  it('publié : le rapport, sans l’énoncé si la case n’est pas cochée', () => {
    expect(visibilite({ publie: true, enonceALEcran: false, rapportEnvoyeLe: null })).toEqual({ rapport: true, enonce: false });
  });
  it('publié, la case cochée : l’énoncé aussi', () => {
    expect(visibilite({ publie: true, enonceALEcran: true, rapportEnvoyeLe: null })).toEqual({ rapport: true, enonce: true });
  });
  it('complet — le PDF parti : tout, publication ou non', () => {
    expect(visibilite({ publie: false, enonceALEcran: false, rapportEnvoyeLe: parti })).toEqual({ rapport: true, enonce: true });
  });
  it('un colleur qui ne joint pas ses énoncés : le rapport, jamais l’énoncé (11 nov. 2026)', () => {
    expect(visibilite({ publie: true, enonceALEcran: true, rapportEnvoyeLe: parti, enonces: false })).toEqual({ rapport: true, enonce: false });
  });
});
