/**
 * **Le classeur des résultats** — au Mur, une question à cases s'éclate en
 * ses choix sous son titre fusionné (Sadik, 19 nov. 2026 : la restauration) ;
 * un quiz garde une colonne par question.
 */
import { describe, expect, it } from 'vitest';
import { feuillesDesResultats } from '@/lib/formulaires/export';
import type { ResultatsDuFormulaire } from '@/lib/formulaires/en-base';

const repas = ['Petit-déjeuner', 'Déjeuner', 'Dîner'];
const definition = { elements: [{ type: 'checkbox', name: 'lundi', title: 'Lundi 30 novembre', choices: repas }, { type: 'checkbox', name: 'mardi', title: 'Mardi 1 décembre', choices: repas }] };
const copie = (nom: string, donnees: Record<string, unknown>) => ({ personneId: nom, nom, donnees, note: null, soumiseLe: '2026-11-19T10:00:00Z' });
const r: ResultatsDuFormulaire = {
  attendus: 2,
  repondu: 2,
  copies: [copie('Ali', { lundi: ['Déjeuner', 'Dîner'], mardi: ['Petit-déjeuner'] }), copie('Sara', { lundi: ['Déjeuner'] })],
  questions: [],
};

describe('le classeur des résultats', () => {
  it('au Mur, un jour fusionné au-dessus de ses repas, un booléen par repas, un total', () => {
    const [reponses] = feuillesDesResultats({ nature: 'sondage', anonyme: false, definition }, r);
    const v = (l: number) => reponses.data[l].map((c) => (c ? c.value : null));
    expect(reponses.data[0][0]).toMatchObject({ value: 'Répondant', rowSpan: 2 });
    expect(reponses.data[0][1]).toMatchObject({ value: 'Lundi 30 novembre', columnSpan: 3 });
    expect(v(0)).toEqual(['Répondant', 'Lundi 30 novembre', null, null, 'Mardi 1 décembre', null, null]);
    expect(v(1)).toEqual([null, ...repas, ...repas]);
    expect(v(2)).toEqual(['Ali', false, true, true, true, false, false]);
    expect(v(3)).toEqual(['Sara', false, true, false, false, false, false]);
    expect(reponses.data[2][1]).toMatchObject({ type: Boolean });
    expect(v(4)).toEqual(['Total', 0, 2, 1, 1, 0, 0]);
    expect(reponses.stickyRowsCount).toBe(2);
    expect(reponses.columns).toHaveLength(7);
  });

  it('un quiz garde une colonne par question', () => {
    const feuilles = feuillesDesResultats({ nature: 'quiz', anonyme: false, definition }, r);
    const reponses = feuilles.find((f) => f.sheet === 'Réponses')!;
    expect(reponses.data[0].map((c) => c?.value)).toEqual(['Répondant', 'Lundi 30 novembre', 'Mardi 1 décembre', 'Note /20']);
    expect(reponses.data[1][1]?.value).toBe('Déjeuner, Dîner');
  });
});
