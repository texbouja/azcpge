import { describe, expect, it } from 'vitest';
import { dansLaVue, tachesDues, type Lectures } from '@/lib/taches-dues/liste';

// Lundi 5 octobre 2026 ; le fuseau UTC rend les instants lisibles.
const F = 'UTC';
const reglages = { delaiAppelMinutes: 30, heureCahier: '19:00', heureProgramme: '19:00', heureRapports: '14:00' };
const vide: Lectures = { appels: [], cahier: [], planches: [], rapports: [], programme: [] };
const a = (iso: string, lu: Partial<Lectures>) => tachesDues({ ...vide, ...lu }, { maintenant: new Date(`${iso}Z`), fuseau: F, reglages });

const appel = {
  id: 's1', debut: '2026-10-06 10:00:00', appelLe: null, rappelAppelLe: null, classeId: 'c', classe: 'MPSI1',
  matiere: 'Maths', destinataireId: 'p', destinataireEmail: 'p@x', prenom: 'P', nom: 'N'
};
const cahier = {
  id: 's2', debut: '2026-10-06 10:00:00', fin: '2026-10-06 11:00:00', classeId: 'c', matiereId: 'm', classe: 'MPSI1',
  matiere: 'Maths', aUneEntree: false, rappelLe: null, destinataireId: 'p', destinataireEmail: 'p@x'
};
const colle = {
  seanceId: 's3', creneauId: 'k1', debut: '2026-10-06 14:00:00', semaine: '2026-10-05', classe: 'MP2', matiere: 'Physique',
  nature: 'colle', colleurId: 'p', eleves: 3, planches: 1
};
const cours = {
  classeId: 'c', matiereId: 'm', classe: 'MPSI1', matiere: 'Maths', personneId: 'p', email: 'p@x',
  aDesColles: true, aUnProgramme: false, rappelLe: null
};

describe('tachesDues — l’appel', () => {
  it('paraît au début de la séance, en retard après le délai du rappel', () => {
    expect(a('2026-10-06T09:59:00', { appels: [appel] })).toEqual([]);
    expect(a('2026-10-06T10:10:00', { appels: [appel] })[0]).toMatchObject({ genre: 'appel', heure: '10:00', enRetard: false });
    expect(a('2026-10-06T10:31:00', { appels: [appel] })[0].enRetard).toBe(true);
  });

  it('quitte la liste une fois fait, ou sept jours après l’échéance', () => {
    expect(a('2026-10-06T10:10:00', { appels: [{ ...appel, appelLe: new Date() }] })).toEqual([]);
    expect(a('2026-10-13T10:29:00', { appels: [appel] })).toHaveLength(1);
    expect(a('2026-10-13T10:31:00', { appels: [appel] })).toEqual([]);
  });

  it('mène à la fenêtre d’appel, avec le retour à la liste', () => {
    expect(a('2026-10-06T10:10:00', { appels: [appel] })[0].lien).toBe('/sis/absences?seance=s1&retour=%2Fsis%2Ftaches');
  });
});

describe('tachesDues — le cahier', () => {
  it('paraît à la fin de la séance, en retard à l’heure du rappel', () => {
    expect(a('2026-10-06T10:30:00', { cahier: [cahier] })).toEqual([]);
    expect(a('2026-10-06T11:00:00', { cahier: [cahier] })[0]).toMatchObject({ genre: 'cahier', enRetard: false });
    expect(a('2026-10-06T19:00:00', { cahier: [cahier] })[0].enRetard).toBe(true);
    expect(a('2026-10-06T11:00:00', { cahier: [{ ...cahier, aUneEntree: true }] })).toEqual([]);
  });
});

describe('tachesDues — les planches', () => {
  it('paraissent la veille à 19 h, en retard au début de la colle', () => {
    expect(a('2026-10-05T18:59:00', { planches: [colle] })).toEqual([]);
    expect(a('2026-10-05T19:00:00', { planches: [colle] })[0]).toMatchObject({ genre: 'planches', nombre: 2, enRetard: false });
    expect(a('2026-10-06T14:00:00', { planches: [colle] })[0].enRetard).toBe(true);
  });

  it('se taisent quand chaque élève a la sienne', () => {
    expect(a('2026-10-05T20:00:00', { planches: [{ ...colle, planches: 3 }] })).toEqual([]);
  });
});

describe('tachesDues — les rapports', () => {
  it('attendent la semaine, en retard le samedi à 14 h', () => {
    const r = { id: 'p', email: 'p@x', rapports: 4, rappelLe: null, semaine: '2026-10-05' };
    expect(a('2026-10-07T09:00:00', { rapports: [r] })[0]).toMatchObject({ genre: 'rapports', nombre: 4, jour: '2026-10-10', enRetard: false });
    expect(a('2026-10-10T14:00:00', { rapports: [r] })[0].enRetard).toBe(true);
  });
});

describe('tachesDues — le programme', () => {
  it('ne paraît que du vendredi 19 h au dimanche soir', () => {
    expect(a('2026-10-08T20:00:00', { programme: [cours] })).toEqual([]);
    expect(a('2026-10-09T18:59:00', { programme: [cours] })).toEqual([]);
    expect(a('2026-10-09T19:00:00', { programme: [cours] })[0]).toMatchObject({ genre: 'programme', jour: '2026-10-09', enRetard: false });
    expect(a('2026-10-11T23:59:00', { programme: [cours] })).toHaveLength(1);
    expect(a('2026-10-12T00:00:00', { programme: [cours] })).toEqual([]);
  });

  it('vise la semaine suivante, et seulement un cours qui a des colles sans programme', () => {
    expect(a('2026-10-10T09:00:00', { programme: [cours] })[0].lien).toContain('semaine=2026-10-12');
    expect(a('2026-10-10T09:00:00', { programme: [{ ...cours, aUnProgramme: true }] })).toEqual([]);
    expect(a('2026-10-10T09:00:00', { programme: [{ ...cours, aDesColles: false }] })).toEqual([]);
  });
});

describe('dansLaVue', () => {
  it('la vue qui contient aujourd’hui montre tout ce qui attend', () => {
    expect(dansLaVue({ jour: '2026-10-01' }, 'jour', '2026-10-06', '2026-10-06')).toBe(true);
    expect(dansLaVue({ jour: '2026-10-01' }, 'semaine', '2026-10-07', '2026-10-06')).toBe(true);
  });

  it('une autre vue, ses seuls jours', () => {
    expect(dansLaVue({ jour: '2026-10-01' }, 'jour', '2026-10-02', '2026-10-06')).toBe(false);
    expect(dansLaVue({ jour: '2026-10-01' }, 'semaine', '2026-09-30', '2026-10-06')).toBe(true);
  });
});
