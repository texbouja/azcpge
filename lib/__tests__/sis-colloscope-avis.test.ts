import { describe, expect, it } from 'vitest';
import { avisDeColloscope, avisDeReprogrammation } from '@/lib/sis/colloscope-avis';

describe('l’avis d’un colloscope publié', () => {
  it('une ligne par ligne, ses créneaux dessous, A DEF en toutes lettres', () => {
    const avis = avisDeColloscope({
      classe: 'MP1',
      lignes: [
        {
          rang: 1,
          rotation: ['G1', 'G2'],
          creneaux: [
            { matiere: 'Maths', colleur: 'DUPONT Jean', jour: 2, debut: '12:00', salle: 'S1' },
            { matiere: 'Anglais', colleur: null, jour: null, debut: null, salle: null }
          ]
        }
      ]
    });
    expect(avis.sujet).toBe('Colloscope — MP1');
    expect(avis.corps).toBe(
      ['Classe : MP1', '', 'Ligne 1 : G1 G2', '  Maths · DUPONT Jean · mardi 12:00 · S1', '  Anglais · à définir · à définir · à définir'].join('\n')
    );
  });

  it('une simulation se nomme', () => {
    expect(avisDeColloscope({ classe: 'MP1', nature: 'simulation', lignes: [] }).sujet).toBe('Simulation de l’oral — MP1');
  });
});

describe('l’avis d’une colle reprogrammée', () => {
  const avant = { jour: '2026-10-27', debut: '12:00', salle: 'S1', colleur: 'A. Benali' };

  it('dit la colle prévue et la nouvelle', () => {
    const a = avisDeReprogrammation({ classe: 'MP1', matiere: 'Mathématiques', groupe: 'G3', avant, apres: { ...avant, jour: '2026-10-29', debut: '16:00' } });
    expect(a.sujet).toBe('Colle déplacée — MP1 · Mathématiques · G3');
    expect(a.corps).toContain('Prévue : mardi 27/10 12:00 · S1 · A. Benali');
    expect(a.corps).toContain('Nouvelle : jeudi 29/10 16:00 · S1 · A. Benali');
  });

  it('une colle supprimée le dit', () => {
    const a = avisDeReprogrammation({ classe: 'MP1', matiere: 'Mathématiques', groupe: 'G3', avant, apres: null });
    expect(a.sujet).toMatch(/^Colle supprimée/);
    expect(a.corps).toContain('Pas de colle cette semaine');
  });
});
