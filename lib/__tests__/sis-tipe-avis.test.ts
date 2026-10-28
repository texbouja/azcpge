import { describe, expect, it } from 'vitest';
import { avisDeDemande, avisDeReponse } from '@/lib/sis/tipe-avis';

describe('les avis du TIPE (0.90.2)', () => {
  it('la demande dit l’élève, sa classe, la matière et l’encadrant actuel', () => {
    const { sujet, corps } = avisDeDemande({ eleve: 'ALAMI Sara', classe: 'MP1', matiere: 'Physique', actuel: 'TAIBI Mimoun' });
    expect(sujet).toBe("TIPE — demande d'encadrement : ALAMI Sara");
    expect(corps).toBe('Élève : ALAMI Sara\nClasse : MP1\nMatière : Physique\nEncadrant actuel : TAIBI Mimoun');
  });

  it('un élève sans encadrant ne dit pas d’encadrant actuel', () => {
    expect(avisDeDemande({ eleve: 'X', classe: 'MP1', matiere: 'Physique', actuel: null }).corps).not.toContain('Encadrant actuel');
  });

  it('la réponse nomme l’encadrant, la matière et l’issue', () => {
    expect(avisDeReponse({ encadrant: 'SEHLI Rachid', matiere: 'Physique', issue: 'acceptee' }).corps).toBe('Encadrant : SEHLI Rachid\nMatière : Physique\nDemande : acceptée');
    expect(avisDeReponse({ encadrant: 'SEHLI Rachid', matiere: 'Physique', issue: 'refusee' }).sujet).toBe("TIPE — demande d'encadrement refusée");
  });
});
