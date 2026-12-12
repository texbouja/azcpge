import { describe, expect, it } from 'vitest';
import { enseignantsPourLEleve, estAcceptee, jourOuRien, nomDuFichier } from '@/lib/sis/recommandations-lettres';

describe('nomDuFichier', () => {
  it('range le nom avant le prénom, comme les listes du centre', () => {
    expect(nomDuFichier('Sami ADIB', 'ENS Paris-Ulm')).toBe('ADIB Sami — ENS Paris-Ulm.docx');
    expect(nomDuFichier('Ahmed Taha TRABELSI', 'ENS', 'pdf')).toBe('Taha TRABELSI Ahmed — ENS.pdf');
  });
});

describe('enseignantsPourLEleve', () => {
  it('les siens de l’année, puis ceux des années passées, puis les autres, dans l’ordre reçu', () => {
    const tous = [
      { id: 'a', nom: 'Zoé ALAMI' },
      { id: 'b', nom: 'Karim BASSO' },
      { id: 'c', nom: 'Rachid SEHLI' },
      { id: 'd', nom: 'Achraf MIRRANE' }
    ];
    const l = enseignantsPourLEleve(tous, new Set(['c', 'a']), new Set(['d', 'a']));
    expect(l.map((e) => [e.id, e.rang])).toEqual([
      ['a', 0],
      ['c', 0],
      ['d', 1],
      ['b', 2]
    ]);
  });
});

describe('jourOuRien', () => {
  it('ne garde qu’un jour AAAA-MM-JJ', () => {
    expect(jourOuRien('2027-01-15')).toBe('2027-01-15');
    expect(jourOuRien('15/01/2027')).toBeNull();
    expect(jourOuRien(null)).toBeNull();
  });
});

describe("l'adresse de l'enseignant, pour l'élève", () => {
  it('ne se donne qu’une fois la demande acceptée', () => {
    expect(['demandee', 'declinee'].map(estAcceptee)).toEqual([false, false]);
    expect(['a_ecrire', 'remise', 'rouverte'].map(estAcceptee)).toEqual([true, true, true]);
  });
});
