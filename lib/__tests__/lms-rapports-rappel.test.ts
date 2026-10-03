import { describe, expect, it } from 'vitest';
import { courrierDuRappel, momentDuRappel } from '@/lib/lms/rapports-rappel';

describe('le rappel des rapports de colle (0.22.2)', () => {
  const fuseau = 'UTC';
  it('le samedi avant 14 h, rien', () => {
    expect(momentDuRappel(new Date('2026-10-03T13:59:00Z'), fuseau)).toEqual({ moment: false, semaine: '2026-09-28' });
  });
  it('le samedi à 14 h, le rappel de la semaine', () => {
    expect(momentDuRappel(new Date('2026-10-03T14:00:00Z'), fuseau)).toEqual({ moment: true, semaine: '2026-09-28' });
  });
  it('le dimanche entier, pour qu’une panne ne le fasse pas sauter', () => {
    expect(momentDuRappel(new Date('2026-10-04T06:00:00Z'), fuseau)).toEqual({ moment: true, semaine: '2026-09-28' });
  });
  it('le vendredi, jamais', () => {
    expect(momentDuRappel(new Date('2026-10-02T18:00:00Z'), fuseau).moment).toBe(false);
  });
  it('le courrier dit le compte et la semaine', () => {
    expect(courrierDuRappel(3, '2026-09-28', 'https://x/lms/colles').sujet).toBe('Rapports de colle — semaine du 28/09');
    expect(courrierDuRappel(1, '2026-09-28', 'l').corps).toMatch(/^1 rapport de colle attend d’être rendu complet/);
  });
});
