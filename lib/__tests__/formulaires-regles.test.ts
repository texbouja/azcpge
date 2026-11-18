import { describe, expect, it } from 'vitest';
import { correctionDue, etatDOuverture } from '@/lib/formulaires/en-base';
import { lireLesReglages } from '@/lib/formulaires/route';
import { gereLeFormulaire } from '@/lib/formulaires/acces';
import type { Garde } from '@/lib/sis/garde';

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

  it('qui écrit, qui lit (0.68.2) : un quiz, son auteur seul l’écrit ; la direction le lit', () => {
    const garde = (adresse: string, roles: string[], ecrans: Record<string, Record<string, string>> = {}, peut: string[] = []) =>
      ({ adresse, session: { roles, ecrans }, peut: (_e: string, a: string) => peut.includes(a) }) as unknown as Garde;
    const quiz = { auteur: 'prof@centre', espace: 'lms' };
    const auteur = garde('Prof@Centre', ['tutor']);
    const collegue = garde('autre@centre', ['tutor']);
    const direction = garde('dir@centre', ['superStaff'], { lms: { consulter_tout: 'lecture' } });
    const admin = garde('sisadmin@centre', ['admin']);
    expect(gereLeFormulaire(auteur, quiz, { ecrire: true })).toBe(true);
    for (const g of [collegue, direction, admin]) expect(gereLeFormulaire(g, quiz, { ecrire: true })).toBe(false);
    expect(gereLeFormulaire(direction, quiz)).toBe(true);
    expect(gereLeFormulaire(admin, quiz)).toBe(true);
    expect(gereLeFormulaire(collegue, quiz)).toBe(false);
    // Le Mur ne change pas : la direction qui le tient et l'administration l'écrivent.
    const mur = { auteur: 'dir@centre', espace: 'mur' };
    expect(gereLeFormulaire(garde('autre@centre', ['superStaff'], {}, ['tenir_le_mur']), mur, { ecrire: true })).toBe(true);
    expect(gereLeFormulaire(admin, mur, { ecrire: true })).toBe(true);
    expect(gereLeFormulaire(collegue, mur)).toBe(false);
  });
});
