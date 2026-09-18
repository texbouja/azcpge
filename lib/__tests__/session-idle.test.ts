import { describe, it, expect } from 'vitest';
import {
  SESSION_IDLE_MS,
  SESSION_ACTIVITY_STEP_MS,
  sessionInactive,
  activiteARafraichir,
} from '@/lib/auth/session-idle';

describe('expiration d’inactivité', () => {
  it('vaut trente minutes', () => {
    expect(SESSION_IDLE_MS).toBe(30 * 60 * 1000);
  });

  it('ne déclare pas expiré un cookie sans horodatage', () => {
    // Ces cookies précèdent le champ. Déconnecter tout le monde au
    // déploiement serait une drôle de façon d'améliorer la sécurité : ils
    // reçoivent leur horodatage à la première écriture.
    expect(sessionInactive(undefined)).toBe(false);
    expect(sessionInactive(Number.NaN)).toBe(false);
  });

  it('expire au-delà du délai, pas avant', () => {
    const maintenant = 1_000_000_000_000;

    expect(sessionInactive(maintenant - SESSION_IDLE_MS + 1_000, maintenant)).toBe(false);
    expect(sessionInactive(maintenant - SESSION_IDLE_MS - 1_000, maintenant)).toBe(true);
  });

  it('ne réécrit le cookie qu’au-delà du pas', () => {
    const maintenant = 1_000_000_000_000;

    // Réécrire à chaque requête coûterait un déchiffrement et un chiffrement
    // par appel, pour une précision dont personne n'a l'usage.
    expect(activiteARafraichir(maintenant - 1_000, maintenant)).toBe(false);
    expect(activiteARafraichir(maintenant - SESSION_ACTIVITY_STEP_MS - 1_000, maintenant)).toBe(true);
    expect(activiteARafraichir(undefined, maintenant)).toBe(true);
  });
});
