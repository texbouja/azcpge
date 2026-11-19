/**
 * **Les résultats d'un formulaire en classeur** (chantier 0.68) : une feuille
 * des copies (une ligne par répondant, une colonne par question, la note d'un
 * quiz), une feuille par question (les choix et leur compte, la réussite).
 */
import { nomDeFeuille, type Cellule, type Feuille } from '@/lib/sis/export-releves';
import { questionsDe, type Definition } from '@/lib/formulaires/definition';
import { pointsDe } from '@/lib/formulaires/questions';
import type { ResultatsDuFormulaire } from '@/lib/formulaires/en-base';

const gras = (value: string, plus: Partial<Cellule> = {}): Cellule => ({ value, type: String, fontWeight: 'bold', ...plus });
const texte = (v: unknown): Cellule | null => {
  if (v === undefined || v === null || v === '') return null;
  if (typeof v === 'number') return { value: v, type: Number };
  if (Array.isArray(v)) return { value: v.join(', '), type: String };
  if (typeof v === 'boolean') return { value: v ? 'Oui' : 'Non', type: String };
  return { value: String(v), type: String };
};

const nombre = (v: number | null | undefined, format = '0.##'): Cellule | null => (v === null || v === undefined ? null : ({ value: v, type: Number, format } as Cellule));

export function feuillesDesResultats(f: { nature: string; anonyme: boolean; definition: unknown }, r: ResultatsDuFormulaire): Feuille[] {
  const questions = questionsDe(f.definition as Definition);
  const quiz = f.nature === 'quiz';
  const pris = new Set<string>();
  // **Les points** (0.68.2) : une ligne par copie, une colonne par question notée, puis le total, le barème, la note.
  const notees = quiz ? questions.filter((q) => q.correctAnswer !== undefined && q.correctAnswer !== null && q.correctAnswer !== '') : [];
  const points: Feuille | null = quiz
    ? {
        sheet: nomDeFeuille('Points', pris),
        data: [
          [...(f.anonyme ? [] : [gras('Répondant')]), ...notees.map((q) => gras(`${q.title ?? q.name} (${pointsDe(q)})`)), gras('Points'), gras('Barème'), gras('Note /20')],
          ...r.copies.map((c) => [
            ...(f.anonyme ? [] : [texte(c.nom)]),
            ...notees.map((q) => nombre(c.detail?.[q.name])),
            nombre(c.points),
            nombre(c.bareme),
            nombre(c.note, '0.00'),
          ]),
        ],
        columns: [...(f.anonyme ? [] : [{ width: 28 }]), ...notees.map(() => ({ width: 14 })), { width: 9 }, { width: 9 }, { width: 10 }],
        stickyRowsCount: 1,
        stickyColumnsCount: f.anonyme ? 0 : 1,
      }
    : null;
  // **Une question à cases, éclatée en ses choix** (Sadik, 19 nov. 2026 :
  // la restauration) : au Mur, son titre se fusionne au-dessus de ses choix,
  // une sous-colonne par choix, un booléen par choix (VRAI coché, FAUX sinon :
  // toute la colonne d'un même type, que le tableur filtre), un total au pied.
  // Les quiz gardent une colonne par question.
  const choixDe = (q: (typeof questions)[number]): string[] | null =>
    !quiz && q.type === 'checkbox' && Array.isArray(q.choices) && q.choices.length ? (q.choices as unknown[]).map((c) => (typeof c === 'object' && c ? String((c as { value?: unknown }).value ?? '') : String(c))) : null;
  const eclatee = questions.some((q) => choixDe(q));
  const coche = (v: unknown, c: string) => (Array.isArray(v) ? v.map(String).includes(c) : String(v ?? '') === c);
  const copies: Feuille = eclatee
    ? {
        sheet: nomDeFeuille('Réponses', pris),
        data: [
          [
            ...(f.anonyme ? [] : [gras('Répondant', { rowSpan: 2, alignVertical: 'center' })]),
            ...questions.flatMap((q) => {
              const choix = choixDe(q);
              return choix ? [gras(q.title ?? q.name, { columnSpan: choix.length, align: 'center' }), ...choix.slice(1).map(() => null)] : [gras(q.title ?? q.name, { rowSpan: 2, alignVertical: 'center' })];
            }),
          ],
          [...(f.anonyme ? [] : [null]), ...questions.flatMap((q) => choixDe(q)?.map((c) => gras(c, { align: 'center' })) ?? [null])],
          ...r.copies.map((c) => [
            ...(f.anonyme ? [] : [texte(c.nom)]),
            ...questions.flatMap((q) => choixDe(q)?.map((ch) => ({ value: coche(c.donnees[q.name], ch), type: Boolean, align: 'center' }) as Cellule) ?? [texte(c.donnees[q.name])]),
          ]),
          [
            ...(f.anonyme ? [] : [gras('Total')]),
            ...questions.flatMap((q) => choixDe(q)?.map((ch) => ({ value: r.copies.filter((c) => coche(c.donnees[q.name], ch)).length, type: Number, fontWeight: 'bold', align: 'center' }) as Cellule) ?? [null]),
          ],
        ],
        columns: [...(f.anonyme ? [] : [{ width: 28 }]), ...questions.flatMap((q) => choixDe(q)?.map(() => ({ width: 14 })) ?? [{ width: 22 }])],
        stickyRowsCount: 2,
        stickyColumnsCount: f.anonyme ? 0 : 1,
      }
    : {
    sheet: nomDeFeuille('Réponses', pris),
    data: [
      [...(f.anonyme ? [] : [gras('Répondant')]), ...questions.map((q) => gras(q.title ?? q.name)), ...(quiz ? [gras('Note /20')] : [])],
      ...r.copies.map((c) => [
        ...(f.anonyme ? [] : [texte(c.nom)]),
        ...questions.map((q) => texte(c.donnees[q.name])),
        ...(quiz ? [c.note === null ? null : ({ value: c.note, type: Number, format: '0.00' } as Cellule)] : [])
      ])
    ],
    columns: [...(f.anonyme ? [] : [{ width: 28 }]), ...questions.map(() => ({ width: 22 })), ...(quiz ? [{ width: 10 }] : [])],
    stickyRowsCount: 1,
    stickyColumnsCount: f.anonyme ? 0 : 1
  };
  const synthese: Feuille = {
    sheet: nomDeFeuille('Par question', pris),
    data: [
      [gras('Question'), gras('Réponses'), gras('Détail'), ...(quiz ? [gras('Réussite %')] : [])],
      ...r.questions.map((q) => [
        texte(q.titre),
        { value: q.reponses, type: Number } as Cellule,
        texte(q.choix ? Object.entries(q.choix).map(([k, n]) => `${k} : ${n}`).join(' · ') : ''),
        ...(quiz ? [q.reussite === undefined || q.reussite === null ? null : ({ value: q.reussite, type: Number } as Cellule)] : [])
      ])
    ],
    columns: [{ width: 40 }, { width: 10 }, { width: 50 }, ...(quiz ? [{ width: 12 }] : [])],
    stickyRowsCount: 1,
    stickyColumnsCount: 1
  };
  return points ? [points, copies, synthese] : [copies, synthese];
}
