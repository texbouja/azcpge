import { describe, expect, it } from 'vitest';
import { lireLaCohorte, OBJECTIFS_MAX, type ConnusDeLaCohorte } from '@/lib/sis/cohorte';

const CONNUS: ConnusDeLaCohorte = {
  annee: { du: '2026-09-01', au: '2027-08-31' },
  natures: new Set(['colle', 'simulation', 'tp']),
  series: new Map([['s1', 'colle']]),
  classes: new Set(['mp1', 'mp2']),
  classesDe: new Map([
    ['e1', new Set(['mp1'])],
    ['e2', new Set(['mp2'])],
    ['e3', new Set(['mpsi1'])]
  ]),
  enseignants: new Set(['p1'])
};

const corps = (plus: Record<string, unknown> = {}) => ({
  nature: 'colle',
  serieId: 's1',
  nom: ' G3 ',
  debutLe: '2026-09-07',
  finLe: '2027-04-03',
  classeIds: ['mp1', 'mp2'],
  membres: ['e1', 'e2', 'e1'],
  animateurs: ['p1'],
  droitMembres: 'lire',
  droitAnimateurs: 'editer',
  ...plus
});

describe('poser une cohorte', () => {
  it('lit une cohorte à travers deux classes, doublons retirés', () => {
    const lu = lireLaCohorte(corps(), CONNUS);
    expect(lu).toEqual({
      ok: true,
      cohorte: expect.objectContaining({ nom: 'G3', serieId: 's1', nouvelleSerie: null, classeIds: ['mp1', 'mp2'], membres: ['e1', 'e2'] })
    });
  });

  it('une série neuve se nomme', () => {
    expect(lireLaCohorte(corps({ serieId: '', nouvelleSerie: 'Colles — MP1' }), CONNUS)).toMatchObject({ ok: true, cohorte: { nouvelleSerie: 'Colles — MP1' } });
    expect(lireLaCohorte(corps({ serieId: '' }), CONNUS)).toMatchObject({ error: 'serie_manquante' });
  });

  it('une série d’une autre nature se refuse', () => {
    expect(lireLaCohorte(corps({ nature: 'tp' }), CONNUS)).toMatchObject({ error: 'serie_inconnue' });
  });

  it('seules les natures de cet écran', () => {
    expect(lireLaCohorte(corps({ nature: 'soutien' }), CONNUS)).toMatchObject({ error: 'nature_inconnue' });
  });

  it('un élève hors des classes choisies se refuse', () => {
    expect(lireLaCohorte(corps({ membres: ['e3'] }), CONNUS)).toMatchObject({ error: 'eleve_hors_classes', champs: ['membres'] });
    expect(lireLaCohorte(corps({ classeIds: ['mp1'], membres: ['e2'] }), CONNUS)).toMatchObject({ error: 'eleve_hors_classes' });
  });

  it('la période tient dans l’année, dans l’ordre', () => {
    expect(lireLaCohorte(corps({ finLe: '2027-09-01' }), CONNUS)).toMatchObject({ error: 'date_invalide', champs: ['finLe'] });
    expect(lireLaCohorte(corps({ debutLe: '2027-05-01' }), CONNUS)).toMatchObject({ error: 'dates_inversees' });
  });

  it('animateur, classe, droit inconnus se refusent', () => {
    expect(lireLaCohorte(corps({ animateurs: ['p9'] }), CONNUS)).toMatchObject({ error: 'animateur_inconnu' });
    expect(lireLaCohorte(corps({ classeIds: [] }), CONNUS)).toMatchObject({ error: 'classe_inconnue' });
    expect(lireLaCohorte(corps({ droitMembres: 'tout' }), CONNUS)).toMatchObject({ error: 'droit_inconnu' });
  });

  it('une cohorte officielle n’envoie ni encadrants, ni droits, ni matière : rien ne change', () => {
    const { animateurs: _a, droitMembres: _m, droitAnimateurs: _d, ...sans } = corps();
    expect(lireLaCohorte(sans, CONNUS)).toMatchObject({ ok: true, cohorte: { animateurs: null, droitMembres: null, droitAnimateurs: null, matiereId: undefined } });
  });

  it('la matière d’une cohorte de professeur se vérifie', () => {
    const avecMatieres = { ...CONNUS, matieres: new Set(['maths']) };
    expect(lireLaCohorte(corps({ matiereId: 'maths' }), avecMatieres)).toMatchObject({ ok: true, cohorte: { matiereId: 'maths' } });
    expect(lireLaCohorte(corps({ matiereId: 'chimie' }), avecMatieres)).toMatchObject({ error: 'matiere_inconnue' });
  });

  it('les objectifs se gardent tels qu’écrits ; absents, ils ne changent pas', () => {
    const texte = '  ## Objectifs\n\n- $\\int_0^1 f$ \n';
    expect(lireLaCohorte(corps({ objectifs: texte }), CONNUS)).toMatchObject({ ok: true, cohorte: { objectifs: texte } });
    expect(lireLaCohorte(corps(), CONNUS)).toMatchObject({ ok: true, cohorte: { objectifs: undefined } });
    expect(lireLaCohorte(corps({ objectifs: 'x'.repeat(OBJECTIFS_MAX + 1) }), CONNUS)).toMatchObject({ error: 'objectifs_trop_longs' });
  });
});
