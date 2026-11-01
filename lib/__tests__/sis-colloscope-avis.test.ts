import { describe, expect, it } from 'vitest';
import { avisDeColloscope, avisDeReprogrammation } from '@/lib/sis/colloscope-avis';

describe('l’avis d’un colloscope publié', () => {
  it('un lien, rien d’autre', () => {
    const avis = avisDeColloscope({ classe: 'MP1' }, 'https://az.mpstar.ma/sis/mes-colles');
    expect(avis).toEqual({ sujet: 'Colloscope — MP1', corps: 'https://az.mpstar.ma/sis/mes-colles' });
  });

  it('une simulation se nomme', () => {
    expect(avisDeColloscope({ classe: 'MP1', nature: 'simulation' }, 'x').sujet).toBe('Simulation de l’oral — MP1');
  });
});

describe('l’avis d’une colle reprogrammée', () => {
  const avant = { jour: '2026-10-27', debut: '12:00', salle: 'S1', colleur: 'A. Benali' };

  it('dit la colle prévue et la nouvelle', () => {
    const a = avisDeReprogrammation({ classe: 'MP1', matiere: 'Mathématiques', groupe: 'G3', semaines: [{ avant, apres: { ...avant, jour: '2026-10-29', debut: '16:00' } }] });
    expect(a.sujet).toBe('Colle déplacée — MP1 · Mathématiques · G3');
    expect(a.corps).toContain('Prévue : mardi 27/10 12:00 · S1 · A. Benali');
    expect(a.corps).toContain('Nouvelle : jeudi 29/10 16:00 · S1 · A. Benali');
  });

  it('une colle supprimée le dit', () => {
    const a = avisDeReprogrammation({ classe: 'MP1', matiere: 'Mathématiques', groupe: 'G3', semaines: [{ avant, apres: null }] });
    expect(a.sujet).toMatch(/^Colle supprimée/);
    expect(a.corps).toContain('Pas de colle cette semaine');
  });

  it('une période fait un seul avis, une semaine après l’autre (0.03.9)', () => {
    const suivante = { ...avant, jour: '2026-11-03' };
    const a = avisDeReprogrammation({ classe: 'MP1', matiere: 'Mathématiques', groupe: 'G3, G4', semaines: [{ avant, apres: null }, { avant: suivante, apres: null }] });
    expect(a.sujet).toBe('Colles supprimées — MP1 · Mathématiques · G3, G4');
    expect(a.corps).toContain('Prévue : mardi 27/10 12:00');
    expect(a.corps).toContain('Prévue : mardi 03/11 12:00');
  });
});
