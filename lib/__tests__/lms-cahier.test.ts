import { describe, expect, it } from 'vitest';
import { compteDeLaFrise, echeanceParDefaut, estDuCahier, lireLEntree, LONGUEUR_MAXIMALE, tenantDeLaSeance } from '@/lib/lms/cahier-regles';

describe('le cahier de textes', () => {
  it('ne porte que les cours et les TP', () => {
    expect(['cours', 'tp', 'colle', 'preparation', 'devoir'].filter(estDuCahier)).toEqual(['cours', 'tp']);
  });

  it('est au professeur du cours, remplacement ou non', () => {
    expect(tenantDeLaSeance({ titulaireId: 't' })).toBe('t');
    expect(tenantDeLaSeance({ titulaireId: null })).toBeNull();
  });

  it('lit une entrée telle qu’écrite : ses notions, son travail', () => {
    const notions = [
      { texte: 'Intersection de sous-groupes.', programme: 'mathematiques-mp-mpi', chemin: ['Structures algébriques usuelles', 'a) Compléments sur les groupes'], genre: 'notion' },
      { texte: 'Correction du DS 2' }
    ];
    expect(lireLEntree({ mode: 'markdown', notions, travail: 'Ex. 4\r\n$x^2$', travailPour: '2026-10-05' })).toEqual({
      entree: { mode: 'markdown', notions, travail: 'Ex. 4\n$x^2$', travailPour: '2026-10-05' }
    });
    expect(lireLEntree({ mode: 'riche', travail: '{"type":"doc"}', travailPour: '' })).toMatchObject({ entree: { notions: [], travailPour: null } });
  });

  it('garde un texte libre sans référence, et ne garde d’une référence que sa forme', () => {
    expect(lireLEntree({ mode: 'markdown', notions: [{ texte: '  Révisions  ', chemin: ['x'] }] })).toMatchObject({ entree: { notions: [{ texte: 'Révisions' }] } });
  });

  it('refuse un mode inconnu, un texte trop long, un jour illisible, des notions mal formées', () => {
    expect(lireLEntree({ mode: 'html' })).toEqual({ raison: 'mode_inconnu' });
    expect(lireLEntree({ mode: 'markdown', travail: 'a'.repeat(LONGUEUR_MAXIMALE + 1) })).toEqual({ raison: 'texte_trop_long' });
    expect(lireLEntree({ mode: 'markdown', travailPour: '5 octobre' })).toEqual({ raison: 'jour_illisible' });
    expect(lireLEntree({ mode: 'markdown', notions: [{ texte: '' }] })).toEqual({ raison: 'notions_illisibles' });
    expect(lireLEntree({ mode: 'markdown', notions: 'Intersection' })).toEqual({ raison: 'notions_illisibles' });
  });

  it('propose pour échéance la prochaine séance du cours, du même groupe', () => {
    const s = [
      { id: 'a', debut: '2026-10-01 08:00:00', cohorteId: null },
      { id: 'b', debut: '2026-10-01 14:00:00', cohorteId: null },
      { id: 'c', debut: '2026-10-03 08:00:00', cohorteId: null },
      { id: 't1', debut: '2026-10-02 10:00:00', cohorteId: 'g1' },
      { id: 't2', debut: '2026-10-09 10:00:00', cohorteId: 'g1' }
    ];
    // Pas le même jour : le travail se donne pour une autre séance.
    expect(echeanceParDefaut(s, s[0])).toBe('2026-10-03');
    expect(echeanceParDefaut(s, s[3])).toBe('2026-10-09');
    expect(echeanceParDefaut(s, s[2])).toBeNull();
  });

  it('compte les séances passées et leurs trous', () => {
    const s = [
      { fin: '2026-10-01 10:00:00', entree: {} },
      { fin: '2026-10-01 12:00:00', entree: null },
      { fin: '2026-10-02 10:00:00', entree: null }
    ];
    expect(compteDeLaFrise(s, '2026-10-01 12:00')).toEqual({ passees: 2, sansEntree: 1 });
  });
});

describe('la mise en service (0107)', () => {
  it('une séance d’avant le lancement ne manque pas d’entrée', () => {
    const s = [
      { fin: '2026-10-02 10:00:00', entree: null },
      { fin: '2026-10-05 10:00:00', entree: null }
    ];
    expect(compteDeLaFrise(s, '2026-10-06 12:00', '2026-10-05')).toEqual({ passees: 2, sansEntree: 1 });
    expect(compteDeLaFrise(s, '2026-10-06 12:00')).toEqual({ passees: 2, sansEntree: 2 });
  });
});
