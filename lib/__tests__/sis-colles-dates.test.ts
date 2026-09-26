import { describe, expect, it } from 'vitest';
import { etatDeLaColle, jourDeLaColle, lundiDe, semainesDeColle } from '@/lib/sis/colles-dates';

// Les vacances 2026-2027 de l'Agenda, telles qu'en base au 26 sept. (MP).
const VACANCES_MP = [
  { debut: '2026-10-19', fin: '2026-10-25' },
  { debut: '2026-12-07', fin: '2026-12-13' },
  { debut: '2027-01-25', fin: '2027-01-31' }
];

describe('les semaines de colle', () => {
  it('saute les semaines de vacances, sans remettre la rotation à zéro', () => {
    const s = semainesDeColle({ debut: '2026-09-07', fin: '2026-11-08' }, VACANCES_MP, 10);
    expect(s.map((x) => x.lundi)).toEqual([
      '2026-09-07', '2026-09-14', '2026-09-21', '2026-09-28', '2026-10-05', '2026-10-12',
      // 19 oct. : vacances
      '2026-10-26', '2026-11-02'
    ]);
    expect(s.map((x) => x.colonne)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('repart de la première colonne après la dernière', () => {
    const s = semainesDeColle({ debut: '2026-09-07', fin: '2026-12-31' }, VACANCES_MP, 10);
    expect(s[9]).toEqual({ lundi: '2026-11-16', colonne: 10 });
    expect(s[10]).toEqual({ lundi: '2026-11-23', colonne: 1 });
  });

  it('la fenêtre MP de l’Agenda, du 7 sept. au 15 févr. : 21 semaines', () => {
    // Le colloscope du staff en compte 20 (il saute le 12 oct. et le 16 nov.,
    // garde le 19 oct.) : l'Agenda fait foi (Sadik, 26 sept.).
    const s = semainesDeColle({ debut: '2026-09-07', fin: '2027-02-20' }, VACANCES_MP, 10);
    expect(s).toHaveLength(21);
    expect(s.at(-1)).toEqual({ lundi: '2027-02-15', colonne: 1 });
  });

  it('un férié posé en vacances d’un jour laisse la semaine compter', () => {
    const ferie = [{ debut: '2026-11-18', fin: '2026-11-18' }];
    const s = semainesDeColle({ debut: '2026-11-16', fin: '2026-11-29' }, ferie, 8);
    expect(s.map((x) => x.lundi)).toEqual(['2026-11-16', '2026-11-23']);
    expect(etatDeLaColle(jourDeLaColle('2026-11-16', 3), { debut: '2026-11-16', fin: '2026-11-29' }, ferie)).toBe('en_vacances');
    expect(etatDeLaColle(jourDeLaColle('2026-11-16', 4), { debut: '2026-11-16', fin: '2026-11-29' }, ferie)).toBe('a_lieu');
  });

  it('une fenêtre qui commence un mercredi : la semaine compte, les colles d’avant sont hors fenêtre', () => {
    const fenetre = { debut: '2026-09-09', fin: '2026-09-30' };
    const s = semainesDeColle(fenetre, [], 8);
    expect(s[0]).toEqual({ lundi: '2026-09-07', colonne: 1 });
    expect(etatDeLaColle(jourDeLaColle('2026-09-07', 1), fenetre, [])).toBe('hors_fenetre');
    expect(etatDeLaColle(jourDeLaColle('2026-09-07', 4), fenetre, [])).toBe('a_lieu');
  });

  it('se ramène au lundi, dimanche compris', () => {
    expect(lundiDe('2026-09-13')).toBe('2026-09-07');
    expect(lundiDe('2026-09-07')).toBe('2026-09-07');
    expect(jourDeLaColle('2026-09-07', 5)).toBe('2026-09-11');
  });

  it('rien sans colonne ou avec une fenêtre inversée', () => {
    expect(semainesDeColle({ debut: '2026-09-07', fin: '2026-10-07' }, [], 0)).toEqual([]);
    expect(semainesDeColle({ debut: '2026-10-07', fin: '2026-09-07' }, [], 8)).toEqual([]);
  });
});
