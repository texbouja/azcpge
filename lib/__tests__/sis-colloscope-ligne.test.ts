import { describe, expect, it } from 'vitest';
import { groupesEnOrdre, lireLaColle, lireLaLigne, rotationDeduite, type Connus } from '@/lib/sis/colloscope-ligne';

const CONNUS: Connus = {
  colonnes: 3,
  groupes: new Set(['G1', 'G2', 'G3']),
  matieres: new Set(['mathematiques', 'francais']),
  colleurs: new Map([
    ['mathematiques', new Set(['p1'])],
    ['francais', new Set(['p1', 'p2'])]
  ]),
  creneaux: new Set(['c1', 'c2'])
};

const creneau = (plus: Record<string, unknown> = {}) => ({
  id: 'c1',
  matiereId: 'mathematiques',
  colleurId: 'p1',
  jour: 2,
  debut: '12:00',
  salle: 'Salle 1',
  ...plus
});

describe('corriger une ligne du colloscope', () => {
  it('lit la rotation conformée et les créneaux', () => {
    const lu = lireLaLigne({ rotation: ['g1', 'G 2', 'G3'], creneaux: [creneau(), creneau({ id: null, matiereId: 'francais' })] }, CONNUS);
    expect(lu).toEqual({
      ok: true,
      ligne: {
        rotation: ['G1', 'G2', 'G3'],
        creneaux: [
          { id: 'c1', matiereId: 'mathematiques', colleurId: 'p1', jour: 2, debut: '12:00', salle: 'Salle 1' },
          { id: null, matiereId: 'francais', colleurId: 'p1', jour: 2, debut: '12:00', salle: 'Salle 1' }
        ]
      }
    });
  });

  it('garde A DEF : jour, heure, salle et colleur nuls', () => {
    const lu = lireLaLigne({ rotation: ['G1', 'G2', 'G3'], creneaux: [creneau({ colleurId: '', jour: null, debut: '', salle: '' })] }, CONNUS);
    expect(lu.ok && lu.ligne.creneaux[0]).toMatchObject({ colleurId: null, jour: null, debut: null, salle: null });
  });

  it('refuse un groupe que personne ne porte, en nommant la colonne', () => {
    expect(lireLaLigne({ rotation: ['G1', 'G9', 'G3'], creneaux: [creneau()] }, CONNUS)).toEqual({
      ok: false,
      error: 'groupe_colle_inconnu',
      champs: ['rotation.1']
    });
  });

  it('refuse une rotation qui n’a pas une colonne par semaine du cycle', () => {
    expect(lireLaLigne({ rotation: ['G1', 'G2'], creneaux: [creneau()] }, CONNUS)).toMatchObject({ error: 'rotation_incomplete' });
  });

  it('refuse un créneau d’une autre ligne, ou nommé deux fois', () => {
    expect(lireLaLigne({ rotation: ['G1', 'G2', 'G3'], creneaux: [creneau({ id: 'c9' })] }, CONNUS)).toMatchObject({ error: 'introuvable' });
    expect(lireLaLigne({ rotation: ['G1', 'G2', 'G3'], creneaux: [creneau(), creneau()] }, CONNUS)).toMatchObject({ error: 'introuvable' });
  });

  it('refuse matière, colleur, jour, heure inconnus', () => {
    const r = (plus: Record<string, unknown>) => lireLaLigne({ rotation: ['G1', 'G2', 'G3'], creneaux: [creneau(plus)] }, CONNUS);
    expect(r({ matiereId: 'chimie' })).toMatchObject({ error: 'matiere_inconnue' });
    expect(r({ colleurId: 'p9' })).toMatchObject({ error: 'colleur_hors_matiere' });
    expect(r({ jour: 8 })).toMatchObject({ error: 'jour_invalide' });
    expect(r({ debut: '24:00' })).toMatchObject({ error: 'heure_invalide' });
  });

  it('un colleur d’une autre matière se refuse', () => {
    const r = lireLaLigne({ rotation: ['G1', 'G2', 'G3'], creneaux: [creneau({ colleurId: 'p2' })] }, CONNUS);
    expect(r).toEqual({ ok: false, error: 'colleur_hors_matiere', champs: ['creneaux.0.colleurId'] });
  });

  it('une ligne a au moins un créneau', () => {
    expect(lireLaLigne({ rotation: ['G1', 'G2', 'G3'], creneaux: [] }, CONNUS)).toMatchObject({ error: 'creneaux_nombre' });
  });
});

describe('ajouter une colle seule', () => {
  it('lit le groupe conformé et le créneau', () => {
    expect(lireLaColle({ groupe: 'g 2', matiereId: 'francais', colleurId: 'p2', jour: 3, debut: '17:00', salle: ' B12 ' }, CONNUS)).toEqual({
      ok: true,
      colle: { groupe: 'G2', creneau: { matiereId: 'francais', colleurId: 'p2', jour: 3, debut: '17:00', salle: 'B12' } }
    });
  });

  it('le vide vaut A DEF, sauf la matière et le groupe', () => {
    expect(lireLaColle({ groupe: 'G1', matiereId: 'mathematiques' }, CONNUS)).toEqual({
      ok: true,
      colle: { groupe: 'G1', creneau: { matiereId: 'mathematiques', colleurId: null, jour: null, debut: null, salle: null } }
    });
    expect(lireLaColle({ matiereId: 'mathematiques' }, CONNUS)).toEqual({ ok: false, error: 'groupe_colle_inconnu', champs: ['groupe'] });
    expect(lireLaColle({ groupe: 'G1' }, CONNUS)).toEqual({ ok: false, error: 'matiere_inconnue', champs: ['matiereId'] });
  });

  it('refuse un groupe que la classe ne porte pas, un colleur hors matière, une heure illisible', () => {
    expect(lireLaColle({ groupe: 'G9', matiereId: 'mathematiques' }, CONNUS)).toMatchObject({ error: 'groupe_colle_inconnu' });
    expect(lireLaColle({ groupe: 'G1', matiereId: 'mathematiques', colleurId: 'p2' }, CONNUS)).toEqual({
      ok: false,
      error: 'colleur_hors_matiere',
      champs: ['colleurId']
    });
    expect(lireLaColle({ groupe: 'G1', matiereId: 'mathematiques', debut: '25:00' }, CONNUS)).toMatchObject({ champs: ['debut'] });
  });
});

describe('la rotation déduite du groupe de la première semaine', () => {
  const groupes = ['G10', 'G2', 'G1', 'G3', 'G4', 'G5', 'G6', 'G7', 'G8', 'G9'];

  it('les groupes se rangent par leur numéro', () => {
    expect(groupesEnOrdre(groupes)).toEqual(['G1', 'G2', 'G3', 'G4', 'G5', 'G6', 'G7', 'G8', 'G9', 'G10']);
  });

  it('reprend la rotation de la ligne qui commence par ce groupe', () => {
    const lignes = [{ rotation: ['G1', 'G3', 'G2'] }, { rotation: ['G2', 'G1', 'G3'] }];
    expect(rotationDeduite('G2', ['G1', 'G2', 'G3'], 3, lignes)).toEqual({ rotation: ['G2', 'G1', 'G3'], ligne: 1 });
  });

  it('sans ligne, tourne sur les groupes de la classe', () => {
    expect(rotationDeduite('G9', groupes, 10, [])).toEqual({
      rotation: ['G9', 'G10', 'G1', 'G2', 'G3', 'G4', 'G5', 'G6', 'G7', 'G8'],
      ligne: null
    });
  });

  it('suit les colonnes du cycle, plus ou moins nombreuses que les groupes', () => {
    expect(rotationDeduite('G2', ['G1', 'G2', 'G3'], 5, []).rotation).toEqual(['G2', 'G3', 'G1', 'G2', 'G3']);
    expect(rotationDeduite('G3', ['G1', 'G2', 'G3', 'G4'], 2, []).rotation).toEqual(['G3', 'G4']);
  });
});
