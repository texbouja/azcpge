import { describe, expect, it } from 'vitest';
import { baremeDe, DELAI_DE_CLOTURE_ACTIF, echeanceDeLEvaluation, estEntiere, etatDeLEvaluation, lireLesEvaluations, noteDe, rapportAEnvoyer, type Rubrique } from '@/lib/lms/evaluation';

const grille: Rubrique[] = [
  { id: 'r1', libelle: 'Maîtrise du cours', maximum: 5 },
  { id: 'r2', libelle: 'Chercher', maximum: 3 },
  { id: 'r3', libelle: 'Communiquer', maximum: 2.5 }
];
const base = { creneauId: 'c1', semaine: '2026-09-28' };
const une = (e: Record<string, unknown>) => lireLesEvaluations({ ...base, evaluations: [{ eleveId: 'e1', ...e }] }, grille);

describe('l’évaluation d’une colle, telle qu’elle se lit', () => {
  it('une note par rubrique, dans son barème', () => {
    expect(une({ notes: { r1: 4.5, r2: 3, r3: 0 }, observations: '  Bien  ' })).toEqual({
      ok: true, ...base, evaluations: [{ eleveId: 'e1', observations: 'Bien', notes: { r1: 4.5, r2: 3, r3: 0 } }]
    });
  });

  it('un brouillon : une rubrique pas encore notée reste vide', () => {
    expect(une({ notes: { r1: 4, r2: null } })).toMatchObject({ ok: true, evaluations: [{ notes: { r1: 4 } }] });
  });

  it('pas de note tant que la fiche n’est pas entière', () => {
    expect(noteDe({ absent: false, notes: { r1: 4, r2: 3 } }, grille)).toBeNull();
    expect(estEntiere({ r1: 4, r2: 3, r3: 1 }, grille)).toBe(true);
  });

  it('hors barème, négative, ou hors des quarts de point : refusée', () => {
    expect(une({ notes: { r1: 5.5, r2: 3, r3: 0 } })).toMatchObject({ ok: false, error: 'note_hors_bareme' });
    expect(une({ notes: { r1: -1, r2: 3, r3: 0 } })).toMatchObject({ ok: false, error: 'note_hors_bareme' });
    expect(une({ notes: { r1: 1.1, r2: 3, r3: 0 } })).toMatchObject({ ok: false, error: 'note_hors_bareme' });
    expect(une({ notes: { r1: 1.3, r2: 3, r3: 0 } })).toMatchObject({ ok: false, error: 'note_hors_bareme' });
    expect(une({ notes: { r1: 2.75, r2: 2.25, r3: 0.5 } }).ok).toBe(true);
    expect(une({ notes: { r1: '4', r2: 3, r3: 0 } })).toMatchObject({ ok: false, error: 'note_hors_bareme' });
  });

  it('une rubrique d’une autre grille se refuse', () => {
    expect(une({ notes: { r1: 1, r2: 1, r3: 1, autre: 1 } })).toMatchObject({ ok: false, error: 'rubrique_inconnue' });
  });

  it('un élève une fois, une semaine qui est un lundi', () => {
    const pleine = { notes: { r1: 1, r2: 1, r3: 1 } };
    expect(lireLesEvaluations({ ...base, evaluations: [{ eleveId: 'e1', ...pleine }, { eleveId: 'e1', ...pleine }] }, grille)).toMatchObject({ ok: false, error: 'eleve_en_double' });
    expect(lireLesEvaluations({ ...base, semaine: '2026-09-29' }, grille)).toMatchObject({ ok: false, error: 'semaine_invalide' });
  });

  it('sans grille pour la matière : l’absence et les observations seules', () => {
    expect(lireLesEvaluations({ ...base, evaluations: [{ eleveId: 'e1', observations: 'x' }] }, [])).toMatchObject({ ok: true, evaluations: [{ notes: {} }] });
  });
});

describe('la note de la colle', () => {
  it('est la somme des rubriques, au centième', () => {
    expect(noteDe({ absent: false, notes: { r1: 4.5, r2: 2.25, r3: 1.25 } }, grille)).toBe(8);
    expect(baremeDe(grille)).toBe(10.5);
  });
  it('n’existe pas pour un absent', () => {
    expect(noteDe({ absent: true, notes: {} }, grille)).toBeNull();
  });
});

describe('l’état de l’évaluation', () => {
  const debut = '2026-09-29 12:00:00', fin = '2026-09-29 13:00:00';
  it('à venir avant le début du créneau, ouverte à partir de lui', () => {
    expect(etatDeLEvaluation(debut, fin, '2026-09-29T11:59', false)).toBe('a_venir');
    expect(etatDeLEvaluation(debut, fin, '2026-09-29T12:00', false)).toBe('ouverte');
  });
  it('close par le colleur, ou d’elle-même 24 h après la fin du créneau — si le délai est actif', () => {
    expect(etatDeLEvaluation(debut, fin, '2026-09-29T14:00', true)).toBe('close');
    expect(etatDeLEvaluation(debut, fin, '2026-09-30T12:59', false)).toBe('ouverte');
    expect(etatDeLEvaluation(debut, fin, '2026-09-30T13:00', false)).toBe(DELAI_DE_CLOTURE_ACTIF ? 'close' : 'ouverte');
    expect(echeanceDeLEvaluation('2026-09-30 17:30:00')).toBe('2026-10-01T17:30');
  });
  it('le délai suspendu (15 oct.) : une colle d’il y a trois semaines reste ouverte jusqu’à sa clôture', () => {
    if (DELAI_DE_CLOTURE_ACTIF) return;
    expect(etatDeLEvaluation(debut, fin, '2026-10-20T09:00', false)).toBe('ouverte');
    expect(etatDeLEvaluation(debut, fin, '2026-10-20T09:00', true)).toBe('close');
  });
});
describe('le rapport à envoyer', () => {
  const t = (h: number) => new Date(Date.UTC(2026, 8, 29, h));
  it('jamais parti, ou l’évaluation changée depuis', () => {
    expect(rapportAEnvoyer({ rapportEnvoyeLe: null, modifieLe: null, creeLe: t(10) })).toBe(true);
    expect(rapportAEnvoyer({ rapportEnvoyeLe: t(11), modifieLe: null, creeLe: t(10) })).toBe(false);
    expect(rapportAEnvoyer({ rapportEnvoyeLe: t(11), modifieLe: t(12), creeLe: t(10) })).toBe(true);
  });
});
