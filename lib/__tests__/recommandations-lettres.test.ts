import { describe, expect, it } from 'vitest';
import { attendreLEditeur, enseignantsPourLEleve, estAcceptee, etatRetabli, jourOuRien, LettreRefusee, nomDuFichier } from '@/lib/sis/recommandations-lettres';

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

describe("attendre que l'éditeur ait rendu la lettre", () => {
  const sans = { pas: 1000, dormir: async () => undefined };
  it('passe aussitôt quand la lettre est libre', async () => {
    let lu = 0;
    await attendreLEditeur(async () => (lu++, false), sans);
    expect(lu).toBe(1);
  });
  it('attend la levée du verrou, après l’enregistrement', async () => {
    const etats = [true, true, true, false];
    await attendreLEditeur(async () => etats.shift()!, sans);
    expect(etats).toEqual([]);
  });
  it('refuse quand l’éditeur reste ouvert', async () => {
    await expect(attendreLEditeur(async () => true, { ...sans, attente: 5000 })).rejects.toEqual(new LettreRefusee('en_edition'));
  });
});

describe('etatRetabli', () => {
  it('une demande close retrouve l’état que sa lettre dit', () => {
    expect(etatRetabli({ lettreNoeud: null, pdfNoeud: null })).toBe('demandee');
    expect(etatRetabli({ lettreNoeud: 'n', pdfNoeud: null })).toBe('a_ecrire');
    expect(etatRetabli({ lettreNoeud: 'n', pdfNoeud: 'p' })).toBe('rouverte');
  });
});
