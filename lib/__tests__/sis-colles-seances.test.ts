import { describe, expect, it } from 'vitest';
import { collesDatees, rapprocher, seancesVoulues, type SeancePosee } from '@/lib/sis/colles-seances';

const creneau = (plus: Record<string, unknown> = {}) => ({
  id: 'k1',
  matiereId: 'mathematiques',
  colleurId: 'p1',
  jour: 2,
  debut: '12:00',
  salle: 'S1',
  ...plus
});

// Deux colonnes, deux lignes : G1/G2 puis G2/G1.
const COLLOSCOPE = {
  colonnes: 2,
  lignes: [
    { rotation: ['G1', 'G2'], creneaux: [creneau()] },
    { rotation: ['G2', 'G1'], creneaux: [creneau({ id: 'k2', matiereId: 'francais', jour: 4, debut: '17:00', salle: null })] }
  ]
};

const FENETRE = { debut: '2026-09-07', fin: '2026-09-27' };

describe('les séances voulues', () => {
  it('une séance par créneau placé et par semaine, le groupe de la colonne', () => {
    const v = seancesVoulues(COLLOSCOPE, FENETRE, []);
    expect(v.filter((s) => s.matiereId === 'mathematiques').map((s) => [s.debut, s.fin, s.groupeColle])).toEqual([
      ['2026-09-08 12:00:00', '2026-09-08 13:00:00', 'G1'],
      ['2026-09-15 12:00:00', '2026-09-15 13:00:00', 'G2'],
      // Troisième semaine : modulo, retour à la première colonne.
      ['2026-09-22 12:00:00', '2026-09-22 13:00:00', 'G1']
    ]);
    expect(v.filter((s) => s.matiereId === 'francais').map((s) => s.groupeColle)).toEqual(['G2', 'G1', 'G2']);
  });

  it('une semaine de vacances saute sans remettre la rotation à zéro', () => {
    const v = seancesVoulues(COLLOSCOPE, FENETRE, [{ debut: '2026-09-14', fin: '2026-09-20' }]);
    expect(v.filter((s) => s.matiereId === 'mathematiques').map((s) => [s.debut.slice(0, 10), s.groupeColle])).toEqual([
      ['2026-09-08', 'G1'],
      ['2026-09-22', 'G2']
    ]);
  });

  it('un jour férié retire la colle de ce jour, pas la semaine', () => {
    const v = seancesVoulues(COLLOSCOPE, FENETRE, [{ debut: '2026-09-15', fin: '2026-09-15' }]);
    expect(v.filter((s) => s.matiereId === 'mathematiques').map((s) => s.debut.slice(0, 10))).toEqual(['2026-09-08', '2026-09-22']);
    expect(v.filter((s) => s.matiereId === 'francais')).toHaveLength(3);
  });

  it('A DEF ne se place pas', () => {
    const v = seancesVoulues({ colonnes: 1, lignes: [{ rotation: ['G1'], creneaux: [creneau({ jour: null }), creneau({ debut: null })] }] }, FENETRE, []);
    expect(v).toEqual([]);
  });

  it('hors de la fenêtre, rien', () => {
    const v = seancesVoulues(COLLOSCOPE, { debut: '2026-09-09', fin: '2026-09-09' }, []);
    expect(v).toEqual([]);
  });
});

const posee = (plus: Partial<SeancePosee> = {}): SeancePosee => ({
  id: 's1',
  debut: '2026-09-08 12:00:00',
  fin: '2026-09-08 13:00:00',
  matiereId: 'mathematiques',
  groupeColle: 'G1',
  colleurId: 'p1',
  salle: 'S1',
  creneauColleId: 'k1',
  figee: false,
  ...plus
});

describe('le rapprochement', () => {
  const voulue = seancesVoulues(COLLOSCOPE, { debut: '2026-09-08', fin: '2026-09-08' }, [])[0];

  it('ce qui n’a pas bougé ne se réécrit pas', () => {
    expect(rapprocher([voulue], [posee()])).toEqual({ poser: [], corriger: [], retirer: [], detacher: [], inchangees: 1 });
  });

  it('une salle corrigée se corrige en place, l’identifiant reste', () => {
    const r = rapprocher([voulue], [posee({ salle: 'S9' })]);
    expect(r.corriger).toEqual([{ id: 's1', voulue }]);
    expect(r.poser).toEqual([]);
  });

  it('un créneau déplacé dans sa semaine : la colle se corrige en place, ses évaluations la suivent', () => {
    const r = rapprocher([voulue], [posee({ debut: '2026-09-09 12:00:00', fin: '2026-09-09 13:00:00' })]);
    expect(r).toMatchObject({ poser: [], retirer: [], corriger: [{ id: 's1', voulue }] });
  });

  it('le passé ne bouge pas : hors de la portée, rien ne se pose, ne se corrige ni ne se retire', () => {
    const passee = posee({ salle: 'S9' });
    const apres = { depuis: '2026-09-10 08:00:00' };
    expect(rapprocher([voulue], [passee], apres)).toEqual({ poser: [], corriger: [], retirer: [], detacher: [], inchangees: 0 });
    expect(rapprocher([], [passee], apres).retirer).toEqual([]);
  });

  it('une semaine seule : celles d’avant et d’après restent', () => {
    const autre = posee({ id: 's2', debut: '2026-09-15 12:00:00', fin: '2026-09-15 13:00:00', groupeColle: 'G2' });
    const r = rapprocher([], [posee(), autre], { depuis: '2026-09-07', au: '2026-09-13' });
    expect(r.retirer).toEqual(['s1']);
  });

  it('ce qui a eu lieu reste : détaché, jamais réécrit', () => {
    expect(rapprocher([], [posee({ figee: true })]).detacher).toEqual(['s1']);
    expect(rapprocher([voulue], [posee({ figee: true, salle: 'S9' })])).toMatchObject({ corriger: [], inchangees: 1 });
  });

  it('un créneau remplacé par un ré-import se raccroche', () => {
    const r = rapprocher([voulue], [posee({ creneauColleId: null })]);
    expect(r.corriger.map((c) => c.id)).toEqual(['s1']);
  });
});

describe('les colles datées', () => {
  it('une colle un jour de vacances est à rattraper, pas oubliée', () => {
    const ferie = [{ debut: '2026-09-15', fin: '2026-09-15' }];
    const d = collesDatees(COLLOSCOPE, FENETRE, ferie).filter((c) => c.matiereId === 'mathematiques');
    expect(d.map((c) => [c.jour, c.etat, c.groupeColle])).toEqual([
      ['2026-09-08', 'a_lieu', 'G1'],
      ['2026-09-15', 'en_vacances', 'G2'],
      ['2026-09-22', 'a_lieu', 'G1']
    ]);
    // Intégrer ne pose que ce qui a lieu.
    expect(seancesVoulues(COLLOSCOPE, FENETRE, ferie).filter((s) => s.matiereId === 'mathematiques')).toHaveLength(2);
  });

  it('une semaine choisie garde sa colonne', () => {
    const d = collesDatees(COLLOSCOPE, FENETRE, [], { entre: { debut: '2026-09-14', fin: '2026-09-20' } });
    expect(d.map((c) => [c.jour, c.colonne, c.groupeColle])).toEqual([
      ['2026-09-15', 2, 'G2'],
      ['2026-09-17', 2, 'G1']
    ]);
  });
});


describe('une colle reprogrammée pour une semaine', () => {
  const autrement = { creneauId: 'k1', semaine: '2026-09-14', annulee: false, jour: 5, debut: '16:00', salle: 'S7', colleurId: 'p2' };

  it('cette semaine-là seule : jour, heure, salle, colleur ; les autres semaines restent', () => {
    const v = seancesVoulues(COLLOSCOPE, FENETRE, [], { reprogrammations: [autrement] }).filter((s) => s.matiereId === 'mathematiques');
    expect(v.map((s) => [s.debut, s.salle, s.colleurId, s.groupeColle])).toEqual([
      ['2026-09-08 12:00:00', 'S1', 'p1', 'G1'],
      ['2026-09-18 16:00:00', 'S7', 'p2', 'G2'],
      ['2026-09-22 12:00:00', 'S1', 'p1', 'G1']
    ]);
  });

  it('elle garde son créneau : intégrée, la séance se corrige en place', () => {
    const v = seancesVoulues(COLLOSCOPE, FENETRE, [], { reprogrammations: [autrement] }).find((s) => s.debut.startsWith('2026-09-18'))!;
    const r = rapprocher([v], [posee({ debut: '2026-09-15 12:00:00', fin: '2026-09-15 13:00:00', groupeColle: 'G2' })]);
    expect(r).toMatchObject({ poser: [], retirer: [], corriger: [{ id: 's1' }] });
  });

  it('pas de colle cette semaine : rien ne se pose, la colle reste à l’écran pour se rétablir', () => {
    const annulee = { ...autrement, annulee: true, jour: null, debut: null };
    expect(seancesVoulues(COLLOSCOPE, FENETRE, [], { reprogrammations: [annulee] }).filter((s) => s.matiereId === 'mathematiques')).toHaveLength(2);
    const d = collesDatees(COLLOSCOPE, FENETRE, [], { entre: { debut: '2026-09-14', fin: '2026-09-20' }, reprogrammations: [annulee] });
    expect(d.find((c) => c.creneauId === 'k1')).toMatchObject({ etat: 'annulee', reprogrammee: true, jour: '2026-09-15' });
  });
});

describe('une colle sur le créneau d’un DS', () => {
  const ds = { debutLe: '2026-09-15', finLe: '2026-09-15', heureDebut: '08:00', heureFin: '12:30' };

  it('le DS la remplace : elle ne se pose pas, elle est à rattraper', () => {
    expect(seancesVoulues(COLLOSCOPE, FENETRE, [], { remplacantes: [ds] }).filter((s) => s.matiereId === 'mathematiques').map((s) => s.debut.slice(0, 10))).toEqual([
      '2026-09-08',
      '2026-09-22'
    ]);
    const d = collesDatees(COLLOSCOPE, FENETRE, [], { remplacantes: [ds] }).find((c) => c.jour === '2026-09-15');
    expect(d).toMatchObject({ etat: 'remplacee', groupeColle: 'G2' });
  });

  it('un DS qui finit avant la colle la laisse', () => {
    expect(seancesVoulues(COLLOSCOPE, FENETRE, [], { remplacantes: [{ ...ds, heureFin: '12:00' }] }).filter((s) => s.matiereId === 'mathematiques')).toHaveLength(3);
  });
});
