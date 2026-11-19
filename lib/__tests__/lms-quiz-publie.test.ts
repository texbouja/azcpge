/**
 * **Le quiz publié** (0.68.4) : le fichier `.quiz.json` du Contenu, sa
 * lecture, ses réglages ; sa place parmi les fichiers d'un dossier.
 */
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/db/client', () => ({ baseSis: vi.fn() }));
vi.mock('@/lib/stalwart/credentials', () => ({ getStalwartCredentials: vi.fn() }));

import { imagesDuDossier, nomDeQuiz, quizDe, type Files } from '@/lib/lms/contenu';
import { lireLeQuiz, reglagesDuQuiz } from '@/lib/lms/quiz-publie';

const quiz = {
  format: 'azcpge.formulaire',
  version: 1,
  nature: 'quiz',
  titre: 'Normes',
  correction: 'aussitot',
  ouvre_le: '2026-12-01T08:00',
  questions: [{ type: 'vrai_faux', enonce: 'Toute boule est convexe.', reponse: true }],
};

describe('lire le fichier d’un quiz', () => {
  it('un quiz seul se lit', () => {
    const l = lireLeQuiz(JSON.stringify(quiz));
    expect(l).toMatchObject({ ok: true, quiz: { titre: 'Normes', correction: 'aussitot', ouvreLe: '2026-12-01T08:00' } });
  });

  it('refuse un sondage, plusieurs quiz, un JSON illisible, un quiz fautif', () => {
    expect(lireLeQuiz(JSON.stringify({ ...quiz, nature: 'sondage', correction: undefined, questions: [{ type: 'texte_long', enonce: 'x' }] }))).toEqual({ ok: false, erreurs: ['nature : ici, un « quiz »'] });
    expect(lireLeQuiz(JSON.stringify({ format: 'azcpge.formulaire', version: 1, formulaires: [{ ...quiz, format: undefined, version: undefined }, { ...quiz, format: undefined, version: undefined }] }))).toEqual({ ok: false, erreurs: ['formulaires : un seul quiz par fichier (2)'] });
    expect(lireLeQuiz('{').ok).toBe(false);
    expect(lireLeQuiz(JSON.stringify({ ...quiz, questions: [{ type: 'vrai_faux', enonce: 'x', reponse: 'oui' }] }))).toEqual({ ok: false, erreurs: ['questions[0].reponse : true ou false'] });
  });

  it('ses heures murales deviennent des instants par le fuseau du centre, jamais par celui de la machine', () => {
    const l = lireLeQuiz(JSON.stringify(quiz));
    if (!l.ok) throw new Error();
    expect(reglagesDuQuiz(l.quiz, 'UTC').ouvreLe?.toISOString()).toBe('2026-12-01T08:00:00.000Z');
    expect(reglagesDuQuiz(l.quiz, 'Africa/Casablanca').ouvreLe).toBeInstanceOf(Date);
    expect(reglagesDuQuiz(l.quiz, 'UTC')).toMatchObject({ anonyme: false, fermeLe: null, titre: 'Normes' });
  });
});

describe('le quiz dans le Contenu', () => {
  const f: Files = {
    compte: 'moi',
    racine: 'r',
    comptes: new Map(),
    noeuds: [
      { id: 'r', name: 'Contenu', parentId: null },
      { id: 'q', name: 'Quiz', parentId: 'r' },
      { id: 'a', name: 'Normes.quiz.json', parentId: 'q', blobId: 'b1' },
      { id: 'd', name: 'Cours.md', parentId: 'r', blobId: 'b2' },
      { id: 'i', name: 'figure.png', parentId: 'r', blobId: 'b3' },
      { id: 'j', name: 'Évaluation.quiz.json', parentId: 'r', blobId: 'b4' },
    ],
  } as unknown as Files;

  it('se range à part des documents et des images', () => {
    expect(quizDe(f).map((q) => q.nom)).toEqual(['Évaluation.quiz.json', 'Normes.quiz.json']);
    expect(imagesDuDossier(f, 'r').map((n) => n.name)).toEqual(['figure.png']);
  });

  it('se nomme libre dans son dossier, l’extension posée une fois', () => {
    expect(nomDeQuiz(f, 'q', 'Normes')).toBe('Normes (2).quiz.json');
    expect(nomDeQuiz(f, 'q', 'Suites.quiz.json')).toBe('Suites.quiz.json');
    expect(nomDeQuiz(f, 'q', 'Séries.json')).toBe('Séries.quiz.json');
    expect(() => nomDeQuiz(f, 'q', '  ')).toThrow();
  });
});

describe('le quiz sur la carte du fil', () => {
  const ouvert = { publieLe: new Date('2026-11-18T10:00:00Z'), retireLe: null, ouvreLe: null, fermeLe: new Date('2026-11-25T18:00:00Z') };
  it('l’élève : à faire, puis rendu avec sa note ; fermé', async () => {
    const { etatDuQuiz } = await import('@/lib/lms/quiz-publie');
    const maintenant = new Date('2026-11-20T08:00:00Z');
    expect(etatDuQuiz(ouvert, maintenant, null)).toEqual({ ouverture: 'ouvert', rendu: false, note: null });
    expect(etatDuQuiz(ouvert, maintenant, { rendu: true, note: 14.5 })).toEqual({ ouverture: 'ouvert', rendu: true, note: 14.5 });
    expect(etatDuQuiz(ouvert, new Date('2026-11-26T08:00:00Z'), null).ouverture).toBe('ferme');
  });
  it('qui l’écrit : ses copies', async () => {
    const { etatDuQuiz } = await import('@/lib/lms/quiz-publie');
    expect(etatDuQuiz(ouvert, new Date('2026-11-20T08:00:00Z'), null, 11)).toMatchObject({ copies: 11 });
  });
});
