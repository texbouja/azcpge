import { describe, expect, it } from 'vitest';
import { tachesDesColles } from '@/lib/taches-dues/colles-de-l-eleve';

const colle = { id: 'k1', debut: '2026-11-03 14:00:00', fin: '2026-11-03 15:00:00', matiere: 'Maths', salle: 'B12', colleur: 'M. X' };

describe('les colles de l’élève dans Mes tâches (0.29.3)', () => {
  it('une tâche par colle, au jour et à l’heure de la colle, avec sa salle et son colleur', () => {
    expect(tachesDesColles([colle], '2026-11-02 20:00')).toEqual([
      { genre: 'colle', cle: 'colle:k1', jour: '2026-11-03', heure: '14:00', classe: null, matiere: 'Maths', nombre: null, lien: '/sis/mes-colles', statut: 'a_venir', salle: 'B12', colleur: 'M. X' }
    ]);
  });
  it('ouverte pendant la colle, terminée après — à l’heure murale du centre', () => {
    expect(tachesDesColles([colle], '2026-11-03 14:30')[0].statut).toBe('ouverte');
    expect(tachesDesColles([colle], '2026-11-03T15:00')[0].statut).toBe('terminee');
    expect(tachesDesColles([{ ...colle, debut: '2026-11-03T14:00:00', fin: '2026-11-03T15:00:00' }], '2026-11-03 13:59')[0].statut).toBe('a_venir');
  });
});
