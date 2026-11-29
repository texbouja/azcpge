import { describe, expect, it } from 'vitest';
import { tableauDeColles, type ClasseDeColles } from '@/lib/sis/tableau-de-colles';
import { trousDeLaGrille } from '@/lib/sis/moyennes';

const colle = (jour: string, note: number) => ({ id: jour, jour, colleur: 'X', colleurId: 'x', absent: false, note, bareme: 20, observations: null });
const classe: ClasseDeColles = {
  id: 'c',
  nom: 'MP',
  matieres: [{ id: 'cat', nom: 'CAT' }],
  semaines: ['2026-10-05'],
  eleves: [
    { personneId: 'a', eleve: 'A', matieres: [{ matiereId: 'cat', matiere: 'CAT', colles: [colle('2026-10-06', 12)], moyenne: 12 }] },
    { personneId: 'b', eleve: 'B', matieres: [] },
    { personneId: 'd', eleve: 'D', matieres: [{ matiereId: 'cat', matiere: 'CAT', colles: [colle('2026-10-06', 15)], moyenne: 15 }], dispensees: ['cat'] }
  ],
  colonnes: [{ matiereId: 'cat', trimestre: 1, devoirId: 'dv', posees: { b: 11, d: 9 } }]
};
const t1 = { rang: 1, debut: '2026-09-01', fin: '2026-12-20' };

describe('la moyenne de colles posée (29 nov.)', () => {
  it('ne remplace jamais une moyenne calculée', () => {
    const a = tableauDeColles(classe, 'cat', t1, '2026-11-29').lignes.find((l) => l.personneId === 'a')!;
    expect(a).toMatchObject({ moyenne: 12, posee: false, aPoser: null });
  });
  it('vaut pour l’élève sans colle notée, et se laisse modifier', () => {
    const b = tableauDeColles(classe, 'cat', t1, '2026-11-29').lignes.find((l) => l.personneId === 'b')!;
    expect(b).toMatchObject({ moyenne: 11, posee: true, aPoser: 'dv' });
  });
  it('vaut seule pour le dispensé, même s’il a des colles', () => {
    const d = tableauDeColles(classe, 'cat', t1, '2026-11-29').lignes.find((l) => l.personneId === 'd')!;
    expect(d).toMatchObject({ moyenne: 9, posee: true, aPoser: 'dv', dispense: true });
  });
  it('ne se pose pas sur l’année', () => {
    const b = tableauDeColles(classe, 'cat', null, '2026-11-29').lignes.find((l) => l.personneId === 'b')!;
    expect(b).toMatchObject({ moyenne: null, aPoser: null });
  });
});

describe('les trous d’un dispensé', () => {
  it('ses devoirs dispensés ne sont pas des trous', () => {
    const devoirs = [
      { id: 'ds', libelle: 'DS', jour: '2026-10-10', trimestre: 1, coefficient: '1', sansEchelle: false },
      { id: 'colle', libelle: 'Colle', jour: '2026-12-20', trimestre: 1, coefficient: '1', sansEchelle: false, source: 'colles' }
    ];
    const trous = trousDeLaGrille({ devoirs, eleves: [{ personneId: 'd', eleve: 'D', notes: { ds: null, colle: 9 }, dispenses: ['ds'] }] });
    expect(trous).toEqual([]);
  });
});
