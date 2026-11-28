import { describe, expect, it, vi } from 'vitest';

// 0.04.4 : ce qui dit qu'une note rendue a changé, et le motif qui l'explique.
vi.mock('@/lib/sis/courrier', () => ({ expedierCourrier: vi.fn() }));
vi.mock('@/lib/identite/mode', () => ({ urlDuSocle: () => 'https://socle' }));

const { fourchetteChangee, memeCopie, motifLu } = await import('@/lib/sis/note-rendue');

describe('memeCopie', () => {
  it('la même valeur, écrite autrement, ne change rien', () => {
    expect(memeCopie({ valeur: '12.50', absent: false }, { valeur: 12.5, absent: false })).toBe(true);
  });
  it('une valeur, une absence, une copie qui naît : trois changements', () => {
    expect(memeCopie({ valeur: '12', absent: false }, { valeur: '13', absent: false })).toBe(false);
    expect(memeCopie({ valeur: '12', absent: false }, { valeur: null, absent: true })).toBe(false);
    expect(memeCopie(null, { valeur: '12', absent: false })).toBe(false);
    // La note sur 20 fixée compte (0.13.7) ; un absent n'en a pas.
    expect(memeCopie({ valeur: '12', absent: false, sur20Fixee: '15.00' }, { valeur: '12', absent: false, sur20Fixee: 15 })).toBe(true);
    expect(memeCopie({ valeur: '12', absent: false, sur20Fixee: null }, { valeur: '12', absent: false, sur20Fixee: '15' })).toBe(false);
    expect(memeCopie({ valeur: '12', absent: false }, { valeur: '12', absent: false, sur20Fixee: null })).toBe(true);
  });
  it('deux absences sont la même copie', () => {
    expect(memeCopie({ valeur: null, absent: true }, { valeur: null, absent: true })).toBe(true);
  });
});

describe('fourchetteChangee', () => {
  it('seule la fourchette compte, écrite en texte ou en nombre', () => {
    expect(fourchetteChangee({ noteMin20: '6.00', noteMax20: '18.00' }, { noteMin20: 6, noteMax20: '18' })).toBe(false);
    expect(fourchetteChangee({ noteMin20: '6.00', noteMax20: '18.00' }, { noteMin20: '5', noteMax20: '18' })).toBe(true);
    expect(fourchetteChangee({ noteMin20: null, noteMax20: null }, { noteMin20: '5', noteMax20: '18' })).toBe(true);
  });
});

describe('motifLu', () => {
  it('un motif vide, ou qui n’est pas du texte, manque', () => {
    expect(motifLu('   ')).toBeNull();
    expect(motifLu(undefined)).toBeNull();
    expect(motifLu(12)).toBeNull();
  });
  it('il se nettoie et se borne', () => {
    expect(motifLu('  Erreur de report.  ')).toBe('Erreur de report.');
    expect(motifLu('x'.repeat(5000))).toHaveLength(1000);
  });
});
