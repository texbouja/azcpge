import { describe, it, expect } from 'vitest';
import {
  decompter,
  PART_DIRECTION,
  SEUIL_EXCEPTION,
  SEUIL_ORDINAIRE,
  type Charge
} from '@/lib/sis/cloture';

// La clôture d'un conseil (chantier 0.04, lot 8, règle 18). Un bulletin se
// décide en conseil de classe, pas par une décision personnelle : c'est une
// disposition légale, et elle commande la forme de cette étape.

const c = (personneId: string, classeId: string, matiereId: string, coefficient: number): Charge => ({
  personneId,
  classeId,
  matiereId,
  coefficient
});

/** Cent points de coefficients, sur quatre professeurs. */
const CENT: Charge[] = [
  c('maths', 'mp1', 'maths', 40),
  c('physique', 'mp1', 'physique', 30),
  c('francais', 'mp1', 'francais', 20),
  c('anglais', 'mp1', 'anglais', 10)
];

describe('le poids appelé', () => {
  it('c’est la somme des charges', () => {
    expect(decompter({ charges: CENT, valide: new Set(), exception: false, directionAValide: false }).poidsAppele).toBe(100);
  });

  // Le coefficient d'une matière est compté **une fois par classe** où elle
  // s'enseigne.
  it('une matière enseignée dans deux classes compte deux fois', () => {
    const d = decompter({
      charges: [c('maths', 'mp1', 'maths', 40), c('maths', 'mp2', 'maths', 40)],
      valide: new Set(),
      exception: false,
      directionAValide: false
    });

    expect(d.poidsAppele).toBe(80);
  });
});

describe('le poids appartient à la matière, pas à la personne', () => {
  // Il ne vote pas plusieurs fois ; c'est la matière qui pèse, et il en porte
  // plusieurs.
  it('qui tient plusieurs charges vote une fois, du cumul', () => {
    const charges = [c('sadik', 'mp1', 'maths', 40), c('sadik', 'mp2', 'maths', 40)];

    const d = decompter({
      charges,
      valide: new Set(['sadik']),
      exception: false,
      directionAValide: false
    });

    expect(d.poidsAppele).toBe(80);
    expect(d.poidsProfesseurs).toBe(80);
    expect(d.manquants).toEqual([]);
  });

  it('et il ne manque qu’une fois', () => {
    const d = decompter({
      charges: [c('sadik', 'mp1', 'maths', 40), c('sadik', 'mp2', 'maths', 40)],
      valide: new Set(),
      exception: false,
      directionAValide: false
    });

    expect(d.manquants).toEqual([{ personneId: 'sadik', poids: 80 }]);
  });
});

describe('la voie ordinaire : deux tiers', () => {
  it('soixante-dix points suffisent sur cent', () => {
    const d = decompter({
      charges: CENT,
      valide: new Set(['maths', 'physique']),
      exception: false,
      directionAValide: false
    });

    expect(d.poidsProfesseurs).toBe(70);
    expect(d.seuil).toBeCloseTo(100 * SEUIL_ORDINAIRE);
    expect(d.atteint).toBe(true);
    expect(d.pourcentage).toBe(70);
  });

  it('soixante n’y suffisent pas', () => {
    const d = decompter({
      charges: CENT,
      valide: new Set(['maths', 'francais']),
      exception: false,
      directionAValide: false
    });

    expect(d.poidsProfesseurs).toBe(60);
    expect(d.atteint).toBe(false);
    expect(d.manquants.map((m) => m.personneId)).toEqual(['physique', 'anglais']);
  });

  // Il préside, il ne vote pas.
  it('la voix du superStaff est nulle hors mesure d’exception', () => {
    const d = decompter({
      charges: CENT,
      valide: new Set(['maths', 'francais']),
      exception: false,
      directionAValide: true
    });

    expect(d.poidsDirection).toBe(0);
    expect(d.atteint).toBe(false);
  });
});

describe('la mesure d’exception', () => {
  // Ce n'est pas plus de monde qu'il faut, c'est un responsable.
  it('quarante points de professeurs suffisent, la direction apportant les cinquante autres', () => {
    const d = decompter({
      charges: CENT,
      valide: new Set(['maths']),
      exception: true,
      directionAValide: true
    });

    expect(d.poidsProfesseurs).toBe(40);
    expect(d.poidsDirection).toBe(50);
    expect(d.poidsAtteint).toBe(90);
    expect(d.seuil).toBeCloseTo(100 * SEUIL_EXCEPTION);
    expect(d.atteint).toBe(true);
  });

  // C'est ce qui garde à la clôture son caractère collectif.
  it('la direction ne peut rien emporter seule — cinquante ne fait pas quatre-vingt-dix', () => {
    const d = decompter({
      charges: CENT,
      valide: new Set(),
      exception: true,
      directionAValide: true
    });

    expect(d.poidsAtteint).toBe(50);
    expect(d.atteint).toBe(false);
  });

  // Les poids des professeurs ne bougent pas, et la somme des coefficients
  // non plus : ce n'est pas un second barème.
  it('elle ne déplace ni les poids ni le poids appelé', () => {
    const ordinaire = decompter({ charges: CENT, valide: new Set(['maths']), exception: false, directionAValide: false });
    const exception = decompter({ charges: CENT, valide: new Set(['maths']), exception: true, directionAValide: true });

    expect(exception.poidsAppele).toBe(ordinaire.poidsAppele);
    expect(exception.poidsProfesseurs).toBe(ordinaire.poidsProfesseurs);
  });

  // Elle relève le seuil : sans la direction, elle est plus exigeante.
  it('sans la voix de la direction, le seuil de quatre-vingt-dix reste à atteindre', () => {
    const d = decompter({
      charges: CENT,
      valide: new Set(['maths', 'physique']),
      exception: true,
      directionAValide: false
    });

    expect(d.poidsAtteint).toBe(70);
    expect(d.atteint).toBe(false);
  });
});

describe('la part de la direction est proportionnelle, et il le faut', () => {
  // La règle 18 l'écrit « cinquante points » et l'illustre « sur cent points
  // de coefficients ». Prise absolument, elle se contredit dès que le conseil
  // pèse peu : c'est le cas constaté en recette, poids appelé de 3.
  const PETIT = [c('maths', 'mp1', 'maths', 1), c('maths2', 'mp2', 'maths', 1), c('maths3', 'mp*', 'maths', 1)];

  it('sur un petit conseil, la direction ne l’emporte toujours pas seule', () => {
    const d = decompter({ charges: PETIT, valide: new Set(), exception: true, directionAValide: true });

    expect(d.poidsAppele).toBe(3);
    expect(d.poidsDirection).toBe(3 * PART_DIRECTION);
    expect(d.atteint).toBe(false);
  });

  // C'était le défaut : 1 professeur + 50 points absolus franchissaient un
  // seuil de 2,7, et la direction seule l'aurait franchi aussi.
  it('et un seul professeur ne suffit pas à franchir les quatre-vingt-dix', () => {
    const d = decompter({ charges: PETIT, valide: new Set(['maths']), exception: true, directionAValide: true });

    expect(d.poidsAtteint).toBe(1 + 1.5);
    expect(d.seuil).toBeCloseTo(2.7);
    // 2,5 < 2,7 : il en faut un second, exactement comme sur cent points.
    expect(d.atteint).toBe(false);
  });

  it('deux professeurs sur trois suffisent, à toute échelle', () => {
    for (const charges of [PETIT, CENT]) {
      const total = charges.reduce((s, x) => s + x.coefficient, 0);
      const deux = charges.slice(0, 2).map((x) => x.personneId);

      const d = decompter({ charges, valide: new Set(deux), exception: true, directionAValide: true });
      const part = d.poidsProfesseurs / total;

      // 40 % de professeurs + 50 % de direction = 90 %.
      expect(d.atteint).toBe(part >= 0.4 - 1e-9);
    }
  });
});

describe('les cas qui ne se closent pas', () => {
  // Il n'y aurait personne pour en répondre, et zéro sur zéro n'est pas une
  // unanimité.
  it('un conseil sans aucune charge ne se clôt pas', () => {
    const d = decompter({ charges: [], valide: new Set(), exception: false, directionAValide: false });

    expect(d.poidsAppele).toBe(0);
    expect(d.atteint).toBe(false);
    expect(d.pourcentage).toBe(0);
  });

  it('une validation de quelqu’un qui ne porte rien ne pèse rien', () => {
    const d = decompter({
      charges: CENT,
      valide: new Set(['un_inconnu']),
      exception: false,
      directionAValide: false
    });

    expect(d.poidsProfesseurs).toBe(0);
  });
});

describe('ce qui a manqué reste lisible', () => {
  // Un bulletin clos à 71 % ne se lit pas comme un bulletin clos à 100 %.
  it('le pourcentage est celui du poids appelé', () => {
    const d = decompter({
      charges: CENT,
      valide: new Set(['maths', 'physique', 'anglais']),
      exception: false,
      directionAValide: false
    });

    expect(d.pourcentage).toBe(80);
    expect(d.atteint).toBe(true);
  });

  it('les manquants se rangent du plus lourd au plus léger', () => {
    const d = decompter({
      charges: CENT,
      valide: new Set(['francais']),
      exception: false,
      directionAValide: false
    });

    expect(d.manquants.map((m) => m.personneId)).toEqual(['maths', 'physique', 'anglais']);
  });
});
