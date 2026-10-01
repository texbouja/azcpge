import { afterEach, describe, expect, it } from 'vitest';
import { periodeDe, periodeVoisine } from '@/lib/lms/periode';

const T = [
  { rang: 1, debut: '2026-09-01', fin: '2026-12-05' },
  { rang: 2, debut: '2026-12-06', fin: '2027-03-20' },
  { rang: 3, debut: '2027-03-21', fin: '2027-06-12' }
];
const avant = process.env.TZ;
afterEach(() => {
  process.env.TZ = avant;
});

describe('la période regardée (0.26)', () => {
  it('le jour, la semaine du lundi au dimanche, le mois, le trimestre', () => {
    expect(periodeDe('jour', '2026-10-01', T)).toEqual({ genre: 'jour', du: '2026-10-01', au: '2026-10-01' });
    expect(periodeDe('semaine', '2026-10-01', T)).toEqual({ genre: 'semaine', du: '2026-09-28', au: '2026-10-04' });
    expect(periodeDe('semaine', '2026-10-04', T)).toEqual({ genre: 'semaine', du: '2026-09-28', au: '2026-10-04' });
    expect(periodeDe('mois', '2026-02-14', T)).toEqual({ genre: 'mois', du: '2026-02-01', au: '2026-02-28' });
    expect(periodeDe('trimestre', '2026-12-06', T)).toEqual({ genre: 'trimestre', du: '2026-12-06', au: '2027-03-20', rang: 2 });
  });

  it('passe à la précédente et à la suivante', () => {
    expect(periodeVoisine(periodeDe('semaine', '2026-10-01', T), -1, T)).toMatchObject({ du: '2026-09-21', au: '2026-09-27' });
    expect(periodeVoisine(periodeDe('mois', '2026-12-15', T), 1, T)).toMatchObject({ du: '2027-01-01', au: '2027-01-31' });
    expect(periodeVoisine(periodeDe('mois', '2027-01-15', T), -1, T)).toMatchObject({ du: '2026-12-01', au: '2026-12-31' });
    expect(periodeVoisine(periodeDe('trimestre', '2026-10-01', T), 1, T)).toMatchObject({ rang: 2 });
    expect(periodeVoisine(periodeDe('trimestre', '2026-10-01', T), -1, T)).toMatchObject({ rang: 1 });
  });

  it('ne dépend pas du fuseau de la machine', () => {
    process.env.TZ = 'Pacific/Kiritimati';
    expect(periodeDe('semaine', '2026-10-01', T)).toMatchObject({ du: '2026-09-28' });
    process.env.TZ = 'Pacific/Midway';
    expect(periodeDe('mois', '2026-10-31', T)).toMatchObject({ du: '2026-10-01', au: '2026-10-31' });
  });
});
