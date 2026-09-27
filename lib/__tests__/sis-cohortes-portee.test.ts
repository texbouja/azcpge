import { describe, expect, it } from 'vitest';
import { classesParCohorte, elevesParCohorte, type CohorteTenue } from '@/lib/sis/cohortes-portee';

const TABLEAU = [
  { nature: 'colle', qualite: 'animateur', ecran: 'classes', action: 'consulter', etendue: 'cohorte' },
  { nature: 'colle', qualite: 'animateur', ecran: 'absences', action: 'appeler', etendue: 'cohorte' }
];

const TENUES: CohorteTenue[] = [
  { cohorteId: 'g1', nature: 'colle', qualite: 'animateur', source: 'colloscope', classeIds: ['mp1'], eleves: ['a', 'b'] },
  { cohorteId: 'g2', nature: 'colle', qualite: 'animateur', source: 'colloscope', classeIds: ['mp1'], eleves: ['c'] },
  { cohorteId: 't1', nature: 'tp', qualite: 'animateur', source: 'nommee', classeIds: ['mp2'], eleves: ['d'] }
];

describe('ce que les cohortes ouvrent', () => {
  it('les élèves de ses cohortes, et eux seuls', () => {
    expect([...(elevesParCohorte(TABLEAU, TENUES, 'mp1', 'classes', 'consulter') ?? [])].sort()).toEqual(['a', 'b', 'c']);
  });

  it('une autre classe : rien, c’est un refus', () => {
    expect(elevesParCohorte(TABLEAU, TENUES, 'mp9', 'classes', 'consulter')).toBeNull();
  });

  it('une nature que le tableau n’ouvre pas : rien', () => {
    expect(elevesParCohorte(TABLEAU, TENUES, 'mp2', 'classes', 'consulter')).toBeNull();
  });

  it('un écran que le tableau n’ouvre pas : rien', () => {
    expect(elevesParCohorte(TABLEAU, TENUES, 'mp1', 'notes', 'consulter')).toBeNull();
  });

  it('les classes où il a quelqu’un à voir', () => {
    expect(classesParCohorte(TABLEAU, TENUES, 'classes', 'consulter')).toEqual(['mp1']);
  });
});
