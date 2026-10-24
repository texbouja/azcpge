import { describe, expect, it } from 'vitest';
import { reamenager } from '@/lib/sis/reamenagement';

// Une règle du mardi 8 h – 10 h ; trois semaines.
const seances = [
  { id: 'a', debut: '2026-11-03 08:00:00', appelFait: true },
  { id: 'b', debut: '2026-11-10 08:00:00', appelFait: false },
  { id: 'c', debut: '2026-11-17 08:00:00', appelFait: false }
];

describe('réaménager une règle pour une période seulement', () => {
  it('seule la semaine choisie bouge, au jour voulu de sa semaine', () => {
    const r = reamenager(seances, { du: '2026-11-09', au: '2026-11-15' }, { jour: 'TH', heureDebut: '14:00', heureFin: '16:00' }, null);
    expect(r.deplacees).toEqual([{ id: 'b', debut: '2026-11-12 14:00:00', fin: '2026-11-12 16:00:00' }]);
    expect(r.gardees).toBe(0);
  });

  it('le jour d’origine s’écarte de la série, avec ceux qui l’étaient déjà', () => {
    const r = reamenager(seances, { du: '2026-11-09', au: '2026-11-15' }, { jour: 'TU', heureDebut: '10:00', heureFin: '12:00' }, '2026-12-22');
    expect(r.exdates).toBe('2026-11-10,2026-12-22');
  });

  it('une séance appelée ne bouge pas, et se compte', () => {
    const r = reamenager(seances, { du: '2026-11-01', au: '2026-11-11' }, { jour: 'TU', heureDebut: '10:00', heureFin: '12:00' }, null);
    expect(r.deplacees.map((d) => d.id)).toEqual(['b']);
    expect(r.gardees).toBe(1);
  });

  it('un dimanche voulu reste dans la semaine de la séance', () => {
    const r = reamenager(seances, { du: '2026-11-16', au: '2026-11-22' }, { jour: 'SU', heureDebut: '09:00', heureFin: '11:00' }, null);
    expect(r.deplacees[0].debut).toBe('2026-11-22 09:00:00');
  });

  it('rien dans la période, rien ne change', () => {
    const r = reamenager(seances, { du: '2027-01-01', au: '2027-01-07' }, { jour: 'TU', heureDebut: '08:00', heureFin: '10:00' }, null);
    expect(r).toEqual({ deplacees: [], gardees: 0, exdates: null });
  });
});
