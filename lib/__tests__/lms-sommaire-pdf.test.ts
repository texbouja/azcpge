import { describe, expect, it } from 'vitest';
import { sectionDeLaPage, sommaireDuPdf, type DocumentPdf, type Signet } from '@/lib/lms/sommaire-pdf';

const ref = (n: number) => ({ num: n, gen: 0 });
const doc = (signets: Signet[] | null, nommees: Record<string, unknown[]> = {}): DocumentPdf => ({
  getOutline: async () => signets,
  getDestination: async (nom) => nommees[nom] ?? null,
  getPageIndex: async (r) => (r as { num: number }).num - 1
});

describe('le sommaire d’un PDF (0.37)', () => {
  it('à plat, avec ses niveaux et ses pages', async () => {
    const s = await sommaireDuPdf(
      doc([
        { title: 'Suites', dest: [ref(1)], items: [{ title: 'Monotonie', dest: [ref(2)], items: [] }] },
        { title: '  Séries\n numériques ', dest: 'sec:series', items: [] }
      ], { 'sec:series': [ref(5)] })
    );
    expect(s).toEqual([
      { titre: 'Suites', page: 1, niveau: 0, dest: [ref(1)] },
      { titre: 'Monotonie', page: 2, niveau: 1, dest: [ref(2)] },
      // La destination reste celle du signet : pdf.js la résout lui-même à la navigation.
      { titre: 'Séries numériques', page: 5, niveau: 0, dest: 'sec:series' }
    ]);
  });
  it('une destination qui ne se résout pas s’écarte, ses enfants restent', async () => {
    const s = await sommaireDuPdf(doc([{ title: 'Perdu', dest: 'inconnu', items: [{ title: 'Enfant', dest: [3], items: [] }] }]));
    expect(s).toEqual([{ titre: 'Enfant', page: 4, niveau: 1, dest: [3] }]);
  });
  it('un PDF sans sommaire : rien', async () => expect(await sommaireDuPdf(doc(null))).toEqual([]));

  it('la section où l’on lit : la dernière commencée', () => {
    const s = [{ titre: 'A', page: 1, niveau: 0, dest: null }, { titre: 'A.1', page: 3, niveau: 1, dest: null }, { titre: 'B', page: 7, niveau: 0, dest: null }];
    expect(sectionDeLaPage(s, 1)?.titre).toBe('A');
    expect(sectionDeLaPage(s, 5)?.titre).toBe('A.1');
    expect(sectionDeLaPage(s, 9)?.titre).toBe('B');
    expect(sectionDeLaPage([{ titre: 'X', page: 2, niveau: 0, dest: null }], 1)).toBeNull();
  });
});
