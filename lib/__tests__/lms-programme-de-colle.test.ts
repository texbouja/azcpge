import { describe, expect, it } from 'vitest';
import { ligneDuProgramme, lireLeProgramme, semaineSuivante } from '@/lib/lms/programme-de-colle';

const base = { classeId: 'k1', matiereId: 'm1', semaine: '2026-10-05', mode: 'riche', details: '' };

describe('le programme de colle de la semaine, tel qu’il se lit', () => {
  it('un titre suffit ; le texte riche est facultatif', () => {
    expect(lireLeProgramme({ ...base, notions: [{ texte: 'Séries entières' }] })).toEqual({
      ok: true,
      programme: { ...base, notions: [{ texte: 'Séries entières' }] }
    });
  });

  it('une entrée du corpus garde sa référence', () => {
    const lu = lireLeProgramme({ ...base, notions: [{ texte: 'Rayon de convergence', programme: 'mp-maths', chemin: ['Séries', 'Rayon'], genre: 'notion' }] });
    expect(lu.ok && lu.programme.notions[0]).toEqual({ texte: 'Rayon de convergence', programme: 'mp-maths', chemin: ['Séries', 'Rayon'], genre: 'notion' });
  });

  it('sans titre, pas de programme', () => {
    expect(lireLeProgramme({ ...base, notions: [], details: 'du texte' })).toMatchObject({ ok: false, error: 'titre_absent' });
  });

  it('la semaine est un lundi', () => {
    expect(lireLeProgramme({ ...base, semaine: '2026-10-07', notions: [{ texte: 'x' }] })).toMatchObject({ ok: false, champ: 'semaine' });
  });

  it('un mode inconnu est refusé', () => {
    expect(lireLeProgramme({ ...base, mode: 'html', notions: [{ texte: 'x' }] })).toMatchObject({ ok: false, error: 'mode_inconnu' });
  });

  it('la ligne d’en-tête joint les notions', () => {
    expect(ligneDuProgramme([{ texte: 'Séries entières' }, { texte: ' Rayon ' }])).toBe('Séries entières ; Rayon');
    expect(ligneDuProgramme([])).toBeNull();
  });

  it('la semaine qu’on prépare est la suivante, quel que soit le jour', () => {
    expect(semaineSuivante('2026-10-02')).toBe('2026-10-05');
    expect(semaineSuivante('2026-10-04')).toBe('2026-10-05');
    expect(semaineSuivante('2026-10-05')).toBe('2026-10-12');
  });
});
