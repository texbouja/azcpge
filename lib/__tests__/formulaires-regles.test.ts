import { describe, expect, it } from 'vitest';
import { correctionDue, etatDOuverture } from '@/lib/formulaires/en-base';
import { lireLesReglages } from '@/lib/formulaires/route';

const d = (s: string) => new Date(s);

describe('les règles des formulaires', () => {
  it('l’état d’ouverture : brouillon, à venir, ouvert, fermé, retiré', () => {
    const base = { publieLe: d('2026-11-01T08:00Z'), retireLe: null, ouvreLe: d('2026-11-10T08:00Z'), fermeLe: d('2026-11-12T08:00Z') };
    expect(etatDOuverture({ ...base, publieLe: null }, d('2026-11-11T00:00Z'))).toBe('brouillon');
    expect(etatDOuverture(base, d('2026-11-09T00:00Z'))).toBe('a_venir');
    expect(etatDOuverture(base, d('2026-11-11T00:00Z'))).toBe('ouvert');
    expect(etatDOuverture(base, d('2026-11-12T08:00Z'))).toBe('ferme');
    expect(etatDOuverture({ ...base, retireLe: d('2026-11-11T00:00Z') }, d('2026-11-11T00:00Z'))).toBe('retire');
  });

  it('la correction n’est due qu’à un quiz, selon son réglage', () => {
    expect(correctionDue({ nature: 'sondage', correction: 'aussitot' }, 'ouvert', true)).toBe(false);
    expect(correctionDue({ nature: 'quiz', correction: 'aussitot' }, 'ouvert', false)).toBe(false);
    expect(correctionDue({ nature: 'quiz', correction: 'aussitot' }, 'ouvert', true)).toBe(true);
    expect(correctionDue({ nature: 'quiz', correction: 'a_la_fermeture' }, 'ouvert', true)).toBe(false);
    expect(correctionDue({ nature: 'quiz', correction: 'a_la_fermeture' }, 'ferme', false)).toBe(true);
    expect(correctionDue({ nature: 'quiz', correction: 'jamais' }, 'ferme', true)).toBe(false);
  });

  it('les réglages : l’heure murale du centre, l’anonymat qui interdit de reprendre sa réponse', () => {
    const definition = { elements: [{ type: 'text', name: 'q' }] };
    const r = lireLesReglages({ titre: ' Repas ', definition, anonyme: true, modifiable: true, ouvreLe: '2026-11-18T12:00', fermeLe: '2026-11-18T14:00' }, 'UTC');
    expect(r).toMatchObject({ ok: true, reglages: { titre: 'Repas', anonyme: true, modifiable: false, correction: 'a_la_fermeture' } });
    if (r.ok) expect(r.reglages.ouvreLe?.toISOString()).toBe('2026-11-18T12:00:00.000Z');
    expect(lireLesReglages({ titre: 'x', definition, ouvreLe: '2026-11-18T14:00', fermeLe: '2026-11-18T12:00' }, 'UTC')).toMatchObject({ ok: false, error: 'fermeture_avant_ouverture' });
    expect(lireLesReglages({ titre: 'x', definition: { elements: [{ type: 'html', name: 'h' }] } }, 'UTC')).toMatchObject({ ok: false, error: 'definition_type_refuse' });
  });
});
