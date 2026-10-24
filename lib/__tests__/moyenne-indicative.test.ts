import { describe, expect, it } from 'vitest';
import { moyenneIndicative } from '@/lib/sis/moyennes';

// La moyenne indicative de la carte d'un élève (0.04.5).

describe('la moyenne indicative', () => {
  const matieres = [
    { matiereId: 'maths', moyenne: 16 },
    { matiereId: 'physique', moyenne: 10 },
    { matiereId: 'tipe', moyenne: 4 },
    { matiereId: 'chimie', moyenne: null }
  ];

  it('pondérée par le barème ; une matière qu’il ne porte pas ne pèse pas', () => {
    // (16 × 9 + 10 × 7) / 16 = 13,375
    expect(moyenneIndicative(matieres, { maths: 9, physique: 7, chimie: 2 })).toBe(13.38);
  });

  it('sans barème, la moyenne simple de ce qui a une note', () => {
    expect(moyenneIndicative(matieres, null)).toBe(10);
  });

  it('rien à peser, rien à montrer', () => {
    expect(moyenneIndicative(matieres, { anglais: 3 })).toBeNull();
  });
});
