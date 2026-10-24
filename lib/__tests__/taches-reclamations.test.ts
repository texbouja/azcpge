import { describe, expect, it } from 'vitest';
import { dansLaVue, tachesDesReclamations } from '@/lib/taches-dues/liste';

describe('les réclamations dans Mes tâches (0.23.2)', () => {
  const ouverte = { id: 'r1', eleve: 'Aya ALAMI', classe: 'MP1', libelle: 'Maths · 14/10 12:00–13:00', creeLe: new Date('2026-10-01T09:00:00Z') };

  it('une tâche par réclamation ouverte, qui ouvre la réclamation', () => {
    const [t] = tachesDesReclamations([ouverte], 'Africa/Casablanca');
    expect(t).toMatchObject({ genre: 'reclamation', jour: '2026-10-01', classe: 'MP1', matiere: 'Aya ALAMI · Maths · 14/10 12:00–13:00', statut: 'ouverte' });
    expect(t.lien).toContain('/sis/reclamations?ouvrir=r1');
  });

  it('elle reste dans la vue du jour, même vieille de plus de sept jours', () => {
    const [t] = tachesDesReclamations([ouverte], 'Africa/Casablanca');
    expect(dansLaVue(t, 'jour', '2026-10-25', '2026-10-25')).toBe(true);
  });
});
