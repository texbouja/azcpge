import { describe, expect, it } from 'vitest';
import { avisDeRemise, avisDeReponse } from '@/lib/sis/recommandations-avis';
import { tachesDesRecommandations } from '@/lib/taches-dues/liste';

const lettre = { enseignant: 'Sadik BOUJAIDA', organisme: 'ENS Paris-Ulm', precision: null };

describe('les avis des lettres', () => {
  it('dit la réponse, en données', () => {
    const a = avisDeReponse({ ...lettre, issue: 'declinee' });
    expect(a.sujet).toBe('Lettre de recommandation — demande déclinée');
    expect(a.corps.split('\n')).toEqual(['Enseignant : Sadik BOUJAIDA', 'Organisme : ENS Paris-Ulm', 'Demande : déclinée']);
  });
  it('dit la remise, avec la précision quand il y en a une', () => {
    const a = avisDeRemise({ ...lettre, precision: 'Sélection internationale' });
    expect(a.sujet).toBe('Lettre de recommandation remise — ENS Paris-Ulm');
    expect(a.corps).toContain('Précision : Sélection internationale');
  });
});

describe('les tâches des lettres', () => {
  const demande = { id: 'd1', eleve: 'Sami ADIB', classe: 'MP*', organisme: 'ENS', demandeeLe: new Date('2026-12-10T09:00:00Z') };
  it('tombe à la date limite, en retard au-delà', () => {
    const [a, b] = tachesDesRecommandations(
      [
        { ...demande, dateLimite: '2027-01-15' },
        { ...demande, id: 'd2', dateLimite: '2026-12-11' }
      ],
      { fuseau: 'UTC', aujourdhui: '2026-12-12' }
    );
    expect(a).toMatchObject({ genre: 'recommandation', jour: '2027-01-15', statut: 'ouverte', classe: 'MP*', matiere: 'Sami ADIB · ENS' });
    expect(a.lien.startsWith('/sis/recommandations?retour=')).toBe(true);
    expect(b.statut).toBe('en_retard');
  });
  it('sans date limite, tombe au jour de la demande', () => {
    const [a] = tachesDesRecommandations([{ ...demande, dateLimite: null }], { fuseau: 'UTC', aujourdhui: '2026-12-12' });
    expect(a).toMatchObject({ jour: '2026-12-10', statut: 'ouverte' });
  });
});
