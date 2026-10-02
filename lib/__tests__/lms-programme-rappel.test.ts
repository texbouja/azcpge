import { describe, expect, it } from 'vitest';
import { courrierDuRappel, rappelsDuProgramme, type CoursARappeler } from '@/lib/lms/programme-rappel';

// UTC : le test ne dépend pas de la version de la base des fuseaux.
const fuseau = 'UTC';
const cours = (c: Partial<CoursARappeler>): CoursARappeler => ({
  classeId: 'k1', matiereId: 'm1', classe: 'MP2', matiere: 'Mathématiques', email: 'prof@x', aDesColles: true, aUnProgramme: false, rappelLe: null, ...c
});
// Le 2 oct. 2026 est un vendredi.
const a = (iso: string) => ({ fuseau, maintenant: new Date(iso), heure: '19:00' });

describe('le rappel du programme de colle', () => {
  it('le vendredi après l’heure : la semaine suivante, un courrier par professeur', () => {
    const v = rappelsDuProgramme([cours({}), cours({ classeId: 'k2', classe: 'MP1' })], a('2026-10-02T19:30:00Z'));
    expect(v.semaine).toBe('2026-10-05');
    expect(v.parDestinataire).toHaveLength(1);
    expect(v.parDestinataire[0].cours.map((c) => c.classe)).toEqual(['MP2', 'MP1']);
  });

  it('le vendredi avant l’heure, rien ; le samedi, tout le jour', () => {
    expect(rappelsDuProgramme([cours({})], a('2026-10-02T18:00:00Z')).moment).toBe(false);
    expect(rappelsDuProgramme([cours({})], a('2026-10-03T08:00:00Z')).parDestinataire).toHaveLength(1);
  });

  it('jamais un autre jour', () => {
    expect(rappelsDuProgramme([cours({})], a('2026-10-01T20:00:00Z')).parDestinataire).toHaveLength(0);
    expect(rappelsDuProgramme([cours({})], a('2026-10-04T20:00:00Z')).parDestinataire).toHaveLength(0);
  });

  it('écartés : sans colle, déjà posé, déjà rappelé, sans adresse', () => {
    const v = rappelsDuProgramme(
      [cours({ aDesColles: false }), cours({ aUnProgramme: true }), cours({ rappelLe: new Date() }), cours({ email: null })],
      a('2026-10-02T19:30:00Z')
    );
    expect(v.parDestinataire).toHaveLength(0);
  });

  it('le courrier nomme la semaine et les cours', () => {
    expect(courrierDuRappel([cours({})], '2026-10-05', 'L')).toEqual({
      sujet: 'Programme de colle à publier — semaine du 05/10',
      corps: 'MP2 — Mathématiques\n\nL\n'
    });
  });
});
