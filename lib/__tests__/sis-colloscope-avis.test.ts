import { describe, expect, it } from 'vitest';
import { avisDeColloscope } from '@/lib/sis/colloscope-avis';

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
