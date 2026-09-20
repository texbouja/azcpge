import { describe, it, expect } from 'vitest';
import { examinerLeChangement, trimestreDuJour, type Changement, type Trimestre } from '@/lib/sis/devoir';

// La matrice de la règle 10. Ce qu'elle protège tient en une phrase : un
// devoir sans événement n'a plus de date, donc plus de trimestre, donc plus de
// bulletin où aller. On refuse plutôt qu'on ne détache.

const TRIMESTRES: Trimestre[] = [
  { id: 't1', rang: 1, debut: '2026-09-01 00:00:00', fin: '2026-12-05 23:59:59' },
  { id: 't2', rang: 2, debut: '2026-12-06 00:00:00', fin: '2027-03-20 23:59:59' },
  { id: 't3', rang: 3, debut: '2027-03-21 00:00:00', fin: '2027-06-12 23:59:59' }
];

const changement = (c: Partial<Changement> = {}): Changement => ({
  natureAvant: 'devoir',
  natureApres: 'devoir',
  classesAvant: ['mp1', 'mp2'],
  classesApres: ['mp1', 'mp2'],
  jourAvant: '2026-10-15',
  jourApres: '2026-10-15',
  ...c
});

describe('le trimestre se déduit de la date, il ne se saisit pas', () => {
  it('chaque jour de l’année tombe dans un trimestre', () => {
    expect(trimestreDuJour('2026-09-01', TRIMESTRES)?.rang).toBe(1);
    expect(trimestreDuJour('2026-12-05', TRIMESTRES)?.rang).toBe(1);
    expect(trimestreDuJour('2026-12-06', TRIMESTRES)?.rang).toBe(2);
    expect(trimestreDuJour('2027-06-12', TRIMESTRES)?.rang).toBe(3);
  });

  // C'est la distraction que la règle 8 vise : un DS du 10 décembre rangé
  // dans le premier trimestre parce qu'on l'y a mis à la main.
  it('le 10 décembre est au deuxième trimestre, et personne n’a à le dire', () => {
    expect(trimestreDuJour('2026-12-10', TRIMESTRES)?.rang).toBe(2);
  });

  // Les trimestres couvrent l'année sans trou : hors d'eux, on est hors année.
  it('hors de l’année, rien — ce n’est pas « à choisir », c’est une faute de saisie', () => {
    expect(trimestreDuJour('2027-07-04', TRIMESTRES)).toBeNull();
    expect(trimestreDuJour('2026-08-20', TRIMESTRES)).toBeNull();
  });
});

describe('sans note, le devoir suit l’agenda sans réserve', () => {
  const vide = {};

  it('il se déplace', () => {
    const v = examinerLeChangement(changement({ jourApres: '2026-12-10' }), vide);
    expect(v.ok).toBe(true);
    expect(v.deplace).toBe(true);
  });

  it('une classe entre sans que rien ne bouge d’autre', () => {
    const v = examinerLeChangement(changement({ classesApres: ['mp1', 'mp2', 'mps'] }), vide);
    expect(v.ok).toBe(true);
    expect(v.avertissements).toEqual([]);
  });

  it('une classe sort', () => {
    expect(examinerLeChangement(changement({ classesApres: ['mp1'] }), vide).ok).toBe(true);
  });

  it('il change de nature, et l’entrée disparaît', () => {
    expect(examinerLeChangement(changement({ natureApres: 'atelier' }), vide).ok).toBe(true);
  });

  it('il est supprimé, et l’entrée disparaît', () => {
    expect(examinerLeChangement(changement({ supprime: true }), vide).ok).toBe(true);
  });
});

describe('dès la première note, la règle s’inverse', () => {
  const note = { mp1: 34, mp2: 28 };

  it('il se déplace encore — une date se corrige', () => {
    expect(examinerLeChangement(changement({ jourApres: '2026-10-22' }), note).ok).toBe(true);
  });

  // L'harmonisation porte sur l'épreuve entière (règle 4) : ajouter une classe
  // déplace les extrêmes, donc les notes sur 20 de tout le monde. Ce n'est pas
  // un refus, c'est le métier — mais cela se dit avant.
  it('une classe qui entre déplace l’échelle de tout le monde, et on l’annonce', () => {
    const v = examinerLeChangement(changement({ classesApres: ['mp1', 'mp2', 'mps'] }), note);

    expect(v.ok).toBe(true);
    expect(v.avertissements).toEqual([{ code: 'echelle_deplacee', classes: ['mps'] }]);
  });

  it('retirer une classe notée est refusé, et le refus la chiffre', () => {
    const v = examinerLeChangement(changement({ classesApres: ['mp1'] }), note);

    expect(v.ok).toBe(false);
    expect(v.refus).toEqual({ code: 'classe_notee_retiree', classeId: 'mp2', notes: 28 });
  });

  // Une classe cochée mais jamais notée n'a rien à perdre.
  it('retirer une classe sans note passe, même sur un devoir noté ailleurs', () => {
    const v = examinerLeChangement(
      changement({ classesAvant: ['mp1', 'mp2', 'mps'], classesApres: ['mp1', 'mp2'] }),
      note
    );

    expect(v.ok).toBe(true);
  });

  it('changer de nature est refusé', () => {
    const v = examinerLeChangement(changement({ natureApres: 'concours' }), note);

    expect(v.ok).toBe(false);
    expect(v.refus).toEqual({ code: 'devoir_note_change_de_nature', notes: 62 });
  });

  it('supprimer est refusé', () => {
    const v = examinerLeChangement(changement({ supprime: true }), note);

    expect(v.ok).toBe(false);
    expect(v.refus).toEqual({ code: 'devoir_note_supprime', notes: 62 });
  });
});

describe('ce qui n’est pas un devoir ne peut rien perdre', () => {
  it('un atelier se supprime, quoi qu’il arrive', () => {
    const v = examinerLeChangement(
      changement({ natureAvant: 'atelier', natureApres: 'atelier', supprime: true }),
      { mp1: 34 }
    );

    expect(v.ok).toBe(true);
  });

  // Le sens du geste : un événement **devient** un devoir. Rien ne s'y oppose,
  // et son entrée naît de là.
  it('un atelier devient un devoir sans réserve', () => {
    expect(examinerLeChangement(changement({ natureAvant: 'atelier' }), {}).ok).toBe(true);
  });
});

describe('un refus ne se prononce pas à moitié', () => {
  // Refuser en laissant passer un avertissement ferait croire qu'une partie du
  // geste a eu lieu.
  it('le refus n’emporte aucun avertissement', () => {
    const v = examinerLeChangement(
      changement({ classesAvant: ['mp1', 'mp2'], classesApres: ['mp1', 'mps'] }),
      { mp2: 28 }
    );

    expect(v.ok).toBe(false);
    expect(v.avertissements).toEqual([]);
  });
});
