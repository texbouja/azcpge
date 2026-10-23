import { describe, expect, it } from 'vitest';
import { avisDeDemande, avisDeReponse } from '@/lib/sis/tipe-avis';

describe('les avis du TIPE (0.90)', () => {
  it('la demande dit l’élève, sa classe, la matière quittée et la voulue', () => {
    const { sujet, corps } = avisDeDemande({ eleve: 'ALAMI Sara', classe: 'MP1', de: 'Mathématiques', vers: 'Physique' });
    expect(sujet).toBe('TIPE — changement de matière : ALAMI Sara');
    expect(corps).toBe('Élève : ALAMI Sara\nClasse : MP1\nMatière : Mathématiques → Physique');
  });

  it('un élève sans matière encore se dit d’un tiret', () => {
    expect(avisDeDemande({ eleve: 'X', classe: 'MP1', de: null, vers: 'Physique' }).corps).toContain('Matière : — → Physique');
  });

  it('la réponse acceptée nomme l’encadrant ; refusée, non', () => {
    expect(avisDeReponse({ vers: 'Physique', issue: 'acceptee', encadrant: 'SEHLI Ali' }).corps).toBe('Matière demandée : Physique\nDemande : acceptée\nEncadrant : SEHLI Ali');
    expect(avisDeReponse({ vers: 'Physique', issue: 'refusee', encadrant: 'SEHLI Ali' }).corps).toBe('Matière demandée : Physique\nDemande : refusée');
  });
});
