import { describe, it, expect } from 'vitest';
import {
  delaiEcoule,
  HeureIllisible,
  instantDeLHeureMurale,
  jourDuCentre,
  minutesAvantEcheance
} from '@/lib/sis/horloge';

// L'horloge du centre. Ce qui s'éprouve ici est la seule chose que le projet
// refuse de laisser au hasard : **d'où vient le fuseau**.
//
// La machine qui exécute ces épreuves est à `Europe/Berlin`. Toutes les
// attentes ci-dessous sont donc fausses de une ou deux heures si une seule
// ligne du module emprunte le fuseau de la machine — c'est exactement ce qui
// est arrivé au chantier 0.03, sur trois mille cinq cents séances.
//
// Et le Maroc a basculé de +1 à +0 le **20 septembre 2026 à 01 h UTC**, au
// milieu de l'année scolaire en cours. Les deux côtés de cette bascule sont
// donc éprouvés : c'est le jour où une approximation se voit.

const CENTRE = 'Africa/Casablanca';

describe('une heure murale devient un instant, et il faut dire où', () => {
  it('avant la bascule, le centre est à +1', () => {
    expect(instantDeLHeureMurale('2026-09-15 08:00:00', CENTRE).toISOString()).toBe(
      '2026-09-15T07:00:00.000Z'
    );
  });

  it('après la bascule, le centre est à +0', () => {
    expect(instantDeLHeureMurale('2026-09-21 08:00:00', CENTRE).toISOString()).toBe(
      '2026-09-21T08:00:00.000Z'
    );
  });

  it('la même heure murale des deux côtés de la bascule donne deux instants', () => {
    // Le cœur du sujet : « huit heures » ne bouge pas, l'instant si.
    const avant = instantDeLHeureMurale('2026-09-19 08:00:00', CENTRE);
    const apres = instantDeLHeureMurale('2026-09-22 08:00:00', CENTRE);

    const jours = (apres.getTime() - avant.getTime()) / 86400000;

    expect(jours).toBeCloseTo(3 + 1 / 24, 6);
  });

  it('le fuseau de la machine n’a aucune prise — Berlin donnerait autre chose', () => {
    // Berlin est à +2 le 15 septembre : une lecture naïve rendrait 06:00Z.
    const instant = instantDeLHeureMurale('2026-09-15 08:00:00', CENTRE);

    expect(instant.toISOString()).not.toBe('2026-09-15T06:00:00.000Z');
    expect(instant.toISOString()).not.toBe('2026-09-15T08:00:00.000Z');
  });

  it('le format de la base passe comme celui de JSCalendar', () => {
    expect(instantDeLHeureMurale('2026-09-21T08:00:00', CENTRE).toISOString()).toBe(
      instantDeLHeureMurale('2026-09-21 08:00:00', CENTRE).toISOString()
    );
  });

  it('les secondes sont facultatives', () => {
    expect(instantDeLHeureMurale('2026-09-21 08:00', CENTRE).toISOString()).toBe(
      '2026-09-21T08:00:00.000Z'
    );
  });

  it('ce qui n’est pas une heure murale se refuse au lieu de rendre un nombre', () => {
    expect(() => instantDeLHeureMurale('hier matin', CENTRE)).toThrow(HeureIllisible);
  });
});

describe('le délai de justification', () => {
  // La séance finit le lundi 21 septembre à 10 h, heure du couloir, soit
  // 10 h UTC. Quarante-huit heures plus tard : mercredi 23 à 10 h UTC.
  const FIN = '2026-09-21 10:00:00';

  it('n’est pas écoulé une heure avant l’échéance', () => {
    expect(delaiEcoule(FIN, CENTRE, 48, new Date('2026-09-23T09:00:00Z'))).toBe(false);
  });

  it('est écoulé une minute après', () => {
    expect(delaiEcoule(FIN, CENTRE, 48, new Date('2026-09-23T10:01:00Z'))).toBe(true);
  });

  it('n’est pas écoulé pile à l’échéance — la minute entamée appartient encore à qui justifie', () => {
    expect(delaiEcoule(FIN, CENTRE, 48, new Date('2026-09-23T10:00:00Z'))).toBe(false);
  });

  it('suit le délai qu’on lui donne, il n’en porte aucun', () => {
    const maintenant = new Date('2026-09-24T09:00:00Z');

    expect(delaiEcoule(FIN, CENTRE, 48, maintenant)).toBe(true);
    expect(delaiEcoule(FIN, CENTRE, 72, maintenant)).toBe(false);
  });

  it('une séance d’avant la bascule compte ses heures depuis son vrai instant', () => {
    // Vendredi 18 septembre 10 h au couloir = 09:00Z (le centre est encore à
    // +1). L'échéance tombe donc à 09:00Z le dimanche, pas à 10:00Z.
    expect(delaiEcoule('2026-09-18 10:00:00', CENTRE, 48, new Date('2026-09-20T09:30:00Z'))).toBe(true);
    expect(delaiEcoule('2026-09-18 10:00:00', CENTRE, 48, new Date('2026-09-20T08:30:00Z'))).toBe(false);
  });

  it('ce qu’il reste se compte en minutes, et devient négatif après', () => {
    expect(minutesAvantEcheance(FIN, CENTRE, 48, new Date('2026-09-23T09:00:00Z'))).toBe(60);
    expect(minutesAvantEcheance(FIN, CENTRE, 48, new Date('2026-09-23T11:00:00Z'))).toBe(-60);
  });
});

describe('le jour du centre', () => {
  it('n’est pas celui de la machine à l’heure où ils diffèrent', () => {
    // 22 h 30 à Rabat le 21, mais déjà le 22 à Berlin (+1 après le 25 oct.).
    expect(jourDuCentre(new Date('2026-09-21T22:30:00Z'), CENTRE)).toBe('2026-09-21');
  });

  it('bascule à minuit du centre, pas ailleurs', () => {
    expect(jourDuCentre(new Date('2026-09-21T23:59:00Z'), CENTRE)).toBe('2026-09-21');
    expect(jourDuCentre(new Date('2026-09-22T00:01:00Z'), CENTRE)).toBe('2026-09-22');
  });

  it('avant la bascule, minuit du centre est à 23 h UTC', () => {
    expect(jourDuCentre(new Date('2026-09-18T23:30:00Z'), CENTRE)).toBe('2026-09-19');
  });
});
