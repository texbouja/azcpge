import { describe, expect, it } from 'vitest';
import { courrierDuSoir, rappelsDuSoir, type SeanceDuSoir } from '@/lib/lms/cahier-rappel';

const s = (plus: Partial<SeanceDuSoir> = {}): SeanceDuSoir => ({
  id: 'a',
  debut: '2026-10-01 08:00:00',
  fin: '2026-10-01 10:00:00',
  classe: 'MP2',
  matiere: 'Mathématiques',
  aUneEntree: false,
  rappelLe: null,
  destinataireEmail: 'prof@mpstar.ma',
  ...plus
});
// Casablanca est à UTC+0 depuis le 20 sept. 2026 : 19 h murales = 19 h UTC.
const cadre = (h: number) => ({ fuseau: 'Africa/Casablanca', heure: '19:00', maintenant: new Date(Date.UTC(2026, 9, 1, h, 0)) });

describe('le rappel du cahier', () => {
  it('part le soir, à l’heure dite, pour les séances du jour sans entrée', () => {
    const v = rappelsDuSoir([s(), s({ id: 'b', debut: '2026-10-01 14:00:00', fin: '2026-10-01 16:00:00' })], cadre(19));
    expect(v.parDestinataire).toEqual([{ email: 'prof@mpstar.ma', seances: [expect.objectContaining({ id: 'a' }), expect.objectContaining({ id: 'b' })] }]);
  });

  it('ne part pas avant l’heure', () => {
    const v = rappelsDuSoir([s()], cadre(18));
    expect(v.heureVenue).toBe(false);
    expect(v.parDestinataire).toEqual([]);
  });

  it('écarte, et dit pourquoi', () => {
    const v = rappelsDuSoir(
      [
        s({ id: 'e', aUneEntree: true }),
        s({ id: 'r', rappelLe: new Date() }),
        s({ id: 'h', debut: '2026-09-30 08:00:00', fin: '2026-09-30 10:00:00' }),
        s({ id: 'f', debut: '2026-10-01 18:00:00', fin: '2026-10-01 20:00:00' }),
        s({ id: 'd', destinataireEmail: null })
      ],
      cadre(19)
    );
    expect(v.parDestinataire).toEqual([]);
    expect(Object.fromEntries(v.ecartees.map((e) => [e.id, e.motif]))).toEqual({
      e: 'entree_ecrite',
      r: 'rappel_deja_parti',
      h: 'pas_aujourdhui',
      f: 'pas_finie',
      d: 'sans_destinataire'
    });
  });

  it('un courrier par professeur', () => {
    const v = rappelsDuSoir([s(), s({ id: 'x', destinataireEmail: 'autre@mpstar.ma' })], cadre(20));
    expect(v.parDestinataire.map((d) => d.email).sort()).toEqual(['autre@mpstar.ma', 'prof@mpstar.ma']);
  });

  it('nomme les séances, sans formule', () => {
    const c = courrierDuSoir([s(), s({ debut: '2026-10-01 14:00:00', fin: '2026-10-01 16:00:00' })], 'https://az.mpstar.ma/lms');
    expect(c.sujet).toBe('Cahier de textes : 2 séances sans entrée (01/10)');
    expect(c.corps).toContain('MP2 — Mathématiques  08:00–10:00');
  });
});
