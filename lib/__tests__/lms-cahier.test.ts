import { describe, expect, it } from 'vitest';
import { compteDeLaFrise, echeanceParDefaut, estDuCahier, lireLEntree, LONGUEUR_MAXIMALE, tenantDeLaSeance } from '@/lib/lms/cahier-regles';

describe('le cahier de textes', () => {
  it('ne porte que les cours et les TP', () => {
    expect(['cours', 'tp', 'colle', 'preparation', 'devoir'].filter(estDuCahier)).toEqual(['cours', 'tp']);
  });

  it('est tenu par le remplaçant s’il y en a un, sinon par le titulaire', () => {
    expect(tenantDeLaSeance({ remplacantId: 'r', titulaireId: 't' })).toBe('r');
    expect(tenantDeLaSeance({ remplacantId: null, titulaireId: 't' })).toBe('t');
    expect(tenantDeLaSeance({ remplacantId: null, titulaireId: null })).toBeNull();
  });

  it('lit une entrée telle qu’écrite', () => {
    expect(lireLEntree({ mode: 'markdown', contenu: 'Chap. 3\r\n$x^2$', travail: '', travailPour: '2026-10-05' })).toEqual({
      entree: { mode: 'markdown', contenu: 'Chap. 3\n$x^2$', travail: '', travailPour: '2026-10-05' }
    });
    expect(lireLEntree({ mode: 'riche', contenu: '{"type":"doc"}', travailPour: '' })).toMatchObject({ entree: { travailPour: null } });
  });

  it('refuse un mode inconnu, un texte trop long, un jour illisible', () => {
    expect(lireLEntree({ mode: 'html' })).toEqual({ raison: 'mode_inconnu' });
    expect(lireLEntree({ mode: 'markdown', contenu: 'a'.repeat(LONGUEUR_MAXIMALE + 1) })).toEqual({ raison: 'texte_trop_long' });
    expect(lireLEntree({ mode: 'markdown', travailPour: '5 octobre' })).toEqual({ raison: 'jour_illisible' });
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
