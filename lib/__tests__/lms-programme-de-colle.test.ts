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

import { courrierDuProgramme, detailsEnTexte } from '@/lib/lms/programme-avis';

describe('l’avis du programme de colle', () => {
  const cours = { classeId: 'k1', classe: 'MP2', matiereId: 'm1', matiere: 'Mathématiques' };
  const p = { classeId: 'k1', matiereId: 'm1', semaine: '2026-10-05', mode: 'markdown' as const, notions: [{ texte: 'Séries entières' }], details: 'Rayon, **somme**' };

  it('le sujet dit la matière, la classe et la semaine ; le corps, le programme et le lien', () => {
    expect(courrierDuProgramme(cours, p, false, 'https://az/lms/colles')).toEqual({
      sujet: 'Programme de colle — Mathématiques, MP2, semaine du 05/10',
      corps: 'Séries entières\n\nRayon, **somme**\n\nhttps://az/lms/colles'
    });
  });

  it('une modification se dit dans le sujet', () => {
    expect(courrierDuProgramme(cours, p, true, 'l').sujet).toMatch(/\(mis à jour\)$/);
  });

  it('le détail riche part en Markdown ; illisible, il ne part pas', () => {
    const riche = JSON.stringify({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Rayon' }] }] });
    expect(detailsEnTexte('riche', riche)).toBe('Rayon');
    expect(detailsEnTexte('riche', '{pas du json')).toBe('');
  });
});
