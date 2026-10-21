import { describe, expect, it } from 'vitest';
import { ecranDe, ecransDesPages, filtreDeChemin, partieDe, personnesRetenues, tranches } from '@/lib/audimat/ecrans';

const correspond = (filtre: string, page: string) => new RegExp(filtre.replace(/^re\./, '')).test(page);

describe('partie, écran, page', () => {
  it('range la page dans sa partie', () => {
    expect(partieDe('/lms/cours/abc1/maths')).toBe('lms');
    expect(partieDe('/')).toBe('accueil');
    expect(partieDe('/plugins/x')).toBe('autre');
  });

  it('efface les identifiants de l’écran, garde les noms', () => {
    expect(ecranDe('/lms/cours/0f3a2b/mathematiques/p/9c1d')).toBe('/lms/cours/:id/mathematiques/p/:id');
    expect(ecranDe('/sis/classes/mpsi1')).toBe('/sis/classes/:id');
    expect(ecranDe('/sis/rapports-de-colle')).toBe('/sis/rapports-de-colle');
    expect(ecranDe('/mail/folder/inbox')).toBe('/mail/folder/inbox');
  });

  it('additionne les valeurs d’un critère, cumule partie et écran', () => {
    const f = filtreDeChemin(['lms', 'mur'], []) as string;
    expect(correspond(f, '/lms')).toBe(true);
    expect(correspond(f, '/mur/articles/abc')).toBe(true);
    expect(correspond(f, '/lmsx')).toBe(false);
    expect(correspond(f, '/sis')).toBe(false);

    const e = filtreDeChemin([], ['/lms/cours/:id']) as string;
    expect(correspond(e, '/lms/cours/abc1')).toBe(true);
    expect(correspond(e, '/lms/cours/abc1/maths')).toBe(false);

    expect(filtreDeChemin(['sis'], ['/lms/cours/:id'])).toBe(false);
    expect(filtreDeChemin([], [])).toBeNull();
  });

  it('reconnaît l’accueil et le reste', () => {
    const a = filtreDeChemin(['accueil'], []) as string;
    expect(correspond(a, '/')).toBe(true);
    expect(correspond(a, '/mur')).toBe(false);
    const autre = filtreDeChemin(['autre'], []) as string;
    expect(correspond(autre, '/plugins/x')).toBe(true);
    expect(correspond(autre, '/mur')).toBe(false);
    expect(correspond(autre, '/')).toBe(false);
  });

  it('regroupe les pages par écran, les plus vus d’abord', () => {
    const ecrans = ecransDesPages([
      { name: '/mur', pageviews: '5', visitors: 2, visits: 3, bounces: 0, totaltime: '60' },
      { name: '/lms/cours/a1', pageviews: '2', visitors: 1, visits: 1, bounces: 0, totaltime: 30 },
      { name: '/lms/cours/b2', pageviews: '7', visitors: 3, visits: 4, bounces: 1, totaltime: '90' },
    ]);
    expect(ecrans.map((e) => [e.ecran, e.pages, e.temps])).toEqual([['/lms/cours/:id', 9, 120], ['/mur', 5, 60]]);
    expect(ecrans[0].detail.map((d) => d.page)).toEqual(['/lms/cours/b2', '/lms/cours/a1']);
  });

  it('donne toutes les tranches, bornées à l’heure présente', () => {
    expect(tranches('2026-10-30', '2026-11-02', 'day')).toEqual(['2026-10-30T00:00', '2026-10-31T00:00', '2026-11-01T00:00', '2026-11-02T00:00']);
    const h = tranches('2026-10-21', '2026-10-21', 'hour', '2026-10-21T16:42');
    expect(h.length).toBe(17);
    expect(h.at(-1)).toBe('2026-10-21T16:00');
  });

  it('croise les critères de personnes', () => {
    expect(personnesRetenues([null, null])).toBeNull();
    expect([...personnesRetenues([new Set(['a', 'b', 'c']), null, new Set(['b', 'c', 'd'])])!]).toEqual(['b', 'c']);
  });
});
