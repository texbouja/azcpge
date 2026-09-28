import { describe, expect, it } from 'vitest';
import { bornesOuvrees, etatDeLaColle, jourDeLaColle, lundiDe, periodesDeColle, retraitsDeColle, semainesDeColle } from '@/lib/sis/colles-dates';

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

// Les concentrations de l'Agenda (MP), sans colle comme les vacances (Sadik, 27 sept.).
const CONCENTRATIONS_MP = [
  { debut: '2026-11-16', fin: '2026-11-22' },
  { debut: '2027-02-22', fin: '2027-02-28' }
];

describe('les périodes de colle d’un niveau', () => {
  it('un bloc par suite de semaines, vacances et concentrations retirées', () => {
    expect(periodesDeColle({ debut: '2026-09-07', fin: '2027-02-21' }, [...VACANCES_MP, ...CONCENTRATIONS_MP])).toEqual([
      { debut: '2026-09-07', fin: '2026-10-18' },
      { debut: '2026-10-26', fin: '2026-11-15' },
      { debut: '2026-11-23', fin: '2026-12-06' },
      { debut: '2026-12-14', fin: '2027-01-24' },
      { debut: '2027-02-01', fin: '2027-02-20' }
    ]);
  });

  it('les bornes saisies se ramènent au premier lundi et au dernier samedi', () => {
    // Un mercredi → le lundi suivant ; un mercredi → le samedi précédent.
    expect(periodesDeColle({ debut: '2026-09-09', fin: '2026-09-30' }, [])).toEqual([{ debut: '2026-09-14', fin: '2026-09-26' }]);
  });

  it('MP : les 20 semaines du colloscope du staff', () => {
    const retraits = [...VACANCES_MP, ...CONCENTRATIONS_MP];
    const periodes = periodesDeColle({ debut: '2026-09-07', fin: '2027-02-21' }, retraits);
    const s = semainesDeColle(periodes, retraits, 10);
    expect(s).toHaveLength(20);
    expect(s.at(-1)).toEqual({ lundi: '2027-02-15', colonne: 10 });
  });

  it('la rotation continue d’une période à l’autre, sans remise à zéro', () => {
    const s = semainesDeColle(
      [
        { debut: '2026-09-07', fin: '2026-09-20' },
        { debut: '2026-09-28', fin: '2026-10-04' }
      ],
      [],
      8
    );
    expect(s).toEqual([
      { lundi: '2026-09-07', colonne: 1 },
      { lundi: '2026-09-14', colonne: 2 },
      { lundi: '2026-09-28', colonne: 3 }
    ]);
    expect(etatDeLaColle('2026-09-22', [{ debut: '2026-09-07', fin: '2026-09-20' }, { debut: '2026-09-28', fin: '2026-10-04' }], [])).toBe('hors_fenetre');
  });
});

describe('une période qui commence un dimanche', () => {
  it('ne fait pas compter la semaine qui s’achève ce jour-là', () => {
    // Bornes posées en ligne le 27 sept. : le 6 sept. est un dimanche.
    expect(semainesDeColle({ debut: '2026-09-06', fin: '2026-09-20' }, [], 10)).toEqual([
      { lundi: '2026-09-07', colonne: 1 },
      { lundi: '2026-09-14', colonne: 2 }
    ]);
    expect(periodesDeColle({ debut: '2026-09-06', fin: '2026-09-20' }, [])).toEqual([{ debut: '2026-09-07', fin: '2026-09-19' }]);
  });

  it('ni une période publiée qui commence ce dimanche', () => {
    const s = semainesDeColle([{ debut: '2026-09-06', fin: '2026-10-18' }, { debut: '2026-10-26', fin: '2026-11-01' }], [], 10);
    expect(s[0]).toEqual({ lundi: '2026-09-07', colonne: 1 });
  });
});

describe('les bornes ouvrées', () => {
  it('un lundi et un samedi restent tels quels', () => {
    expect(bornesOuvrees({ debut: '2026-09-07', fin: '2027-02-20' })).toEqual({ debut: '2026-09-07', fin: '2027-02-20' });
  });

  it('un dimanche : le lundi qui suit, le samedi qui précède', () => {
    expect(bornesOuvrees({ debut: '2026-09-06', fin: '2027-02-21' })).toEqual({ debut: '2026-09-07', fin: '2027-02-20' });
  });

  it('en milieu de semaine : le lundi suivant, le samedi précédent', () => {
    // Vendredi 9 avril → samedi 3 avril.
    expect(bornesOuvrees({ debut: '2026-09-08', fin: '2027-04-09' })).toEqual({ debut: '2026-09-14', fin: '2027-04-03' });
  });
});


describe('ce que chaque exclusion retire (Sadik, 29 sept.)', () => {
  // Données de 2026-2027 : un concours blanc du lundi au vendredi, un férié d'un jour.
  const concoursT1 = { debut: '2026-11-23', fin: '2026-11-27', type: 'concours' };
  const ferie = { debut: '2026-11-18', fin: '2026-11-18', type: 'vacance' };
  const fenetre = { debut: '2026-11-09', fin: '2026-12-05' };

  it('un concours blanc du lundi au vendredi retire toute la semaine, samedi compris', () => {
    expect(retraitsDeColle([concoursT1])).toEqual([{ debut: '2026-11-23', fin: '2026-11-29' }]);
    const semaines = semainesDeColle(fenetre, retraitsDeColle([concoursT1]), 10).map((s) => s.lundi);
    expect(semaines).toEqual(['2026-11-09', '2026-11-16', '2026-11-30']);
  });

  it('la rotation reprend après le concours, sans colonne perdue', () => {
    const cols = semainesDeColle(fenetre, retraitsDeColle([concoursT1]), 10).map((s) => s.colonne);
    expect(cols).toEqual([1, 2, 3]);
  });

  it('un concours à cheval sur deux semaines les retire toutes les deux', () => {
    expect(retraitsDeColle([{ debut: '2026-11-26', fin: '2026-12-02', type: 'concours' }])).toEqual([
      { debut: '2026-11-23', fin: '2026-11-29' },
      { debut: '2026-11-30', fin: '2026-12-06' }
    ]);
  });

  it('un férié d’un ou deux jours ne retire pas la semaine, ne coupe pas les périodes', () => {
    expect(semainesDeColle(fenetre, retraitsDeColle([ferie]), 10).map((s) => s.lundi)).toEqual([
      '2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30'
    ]);
    expect(periodesDeColle(fenetre, retraitsDeColle([ferie, { debut: '2026-11-19', fin: '2026-11-19', type: 'vacance' }]))).toEqual([
      { debut: '2026-11-09', fin: '2026-12-05' }
    ]);
  });

  it('le concours coupe les périodes du niveau', () => {
    expect(periodesDeColle(fenetre, retraitsDeColle([concoursT1]))).toEqual([
      { debut: '2026-11-09', fin: '2026-11-22' },
      { debut: '2026-11-30', fin: '2026-12-05' }
    ]);
  });
});
