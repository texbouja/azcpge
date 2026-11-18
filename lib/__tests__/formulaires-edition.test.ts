/**
 * **L'édition d'un formulaire** (chantier 0.68.1) — changer de type sans
 * rien perdre : la recette du 18 nov. avait vidé les choix d'une question
 * passée de *Choix unique* à *Choix multiple*, sans retour possible.
 */
import { describe, expect, it } from 'vitest';
import { annuler, changerDeType, deplacer, dupliquerLaQuestion, historiqueNeuf, inserer, nomNeuf, poser, questionNeuve, retablir, retirer, PROFONDEUR_DE_L_HISTORIQUE, type Reserve } from '@/lib/formulaires/edition';
import type { Question, TypeDeQuestion } from '@/lib/formulaires/questions';

const unique: Question = { type: 'radiogroup', name: 'q1', title: 'Quel axiome ?', isRequired: true, choices: ['Positivité', 'Séparation', 'Homogénéité'], correctAnswer: 'Séparation' };

/** Enchaîne les types, et rend la question et la réserve finales. */
function parcours(q: Question, types: TypeDeQuestion[], reserve: Reserve = {}) {
  let etat = { question: q, reserve };
  for (const t of types) etat = changerDeType(etat.question, t, etat.reserve);
  return etat;
}

describe('changer de type', () => {
  it('passe les choix au choix multiple, la bonne réponse en liste', () => {
    const { question } = changerDeType(unique, 'checkbox', {});
    expect(question).toEqual({ ...unique, type: 'checkbox', correctAnswer: ['Séparation'] });
  });

  it('revient au type d’origine à l’identique', () => {
    for (const types of [['checkbox', 'radiogroup'], ['boolean', 'radiogroup'], ['text', 'rating', 'comment', 'radiogroup'], ['ranking', 'radiogroup']] as TypeDeQuestion[][]) {
      expect(parcours(unique, types).question).toEqual(unique);
    }
  });

  it('garde les choix modifiés sous un autre type à choix', () => {
    let etat = changerDeType(unique, 'checkbox', {});
    etat = { ...etat, question: { ...etat.question, choices: [...(etat.question.choices as string[]), 'Triangulaire'] } };
    const { question } = changerDeType(etat.question, 'radiogroup', etat.reserve);
    expect(question.choices).toEqual(['Positivité', 'Séparation', 'Homogénéité', 'Triangulaire']);
    expect(question.correctAnswer).toBe('Séparation');
  });

  it('retrouve les choix après un détour par un type sans choix', () => {
    const { question } = parcours(unique, ['boolean', 'checkbox']);
    expect(question.choices).toEqual(unique.choices);
    expect(question.correctAnswer).toEqual(['Séparation']);
  });

  it('ne garde pas une bonne réponse dont le choix a disparu', () => {
    let etat = changerDeType(unique, 'checkbox', {});
    etat = { ...etat, question: { ...etat.question, choices: ['Positivité', 'Homogénéité'], correctAnswer: undefined } };
    const { question } = changerDeType(etat.question, 'radiogroup', etat.reserve);
    expect(question.correctAnswer).toBeUndefined();
    expect('correctAnswer' in question).toBe(false);
  });

  it('choix multiple à plusieurs bonnes → choix unique : aucune bonne imposée, et elles reviennent', () => {
    const multiple: Question = { type: 'checkbox', name: 'q9', title: 'Fermés', choices: ['a', 'b', 'c'], correctAnswer: ['a', 'c'] };
    const aller = changerDeType(multiple, 'radiogroup', {});
    expect('correctAnswer' in aller.question).toBe(false);
    expect(changerDeType(aller.question, 'checkbox', aller.reserve).question).toEqual(multiple);
  });

  it('garde la tolérance d’une réponse numérique, et la bonne réponse Faux d’un vrai/faux', () => {
    const nombre: Question = { type: 'text', name: 'q15', title: '$|||A|||_1$', inputType: 'number', correctAnswer: 6, tolerance: 0.5 };
    expect(parcours(nombre, ['radiogroup', 'boolean', 'text']).question).toEqual(nombre);
    const faux: Question = { type: 'boolean', name: 'q6', title: 'Converge ?', correctAnswer: false, labelTrue: 'Vrai', labelFalse: 'Faux' };
    expect(parcours(faux, ['text', 'boolean']).question).toEqual(faux);
  });

  it('un type neuf naît avec ses propriétés, sans traîner celles d’un autre', () => {
    const { question } = changerDeType({ type: 'text', name: 'q', title: 'x', inputType: 'number', correctAnswer: 3 }, 'rating', {});
    expect(question).toEqual({ type: 'rating', name: 'q', title: 'x', rateMin: 1, rateMax: 5 });
  });

  it('les réserves de deux questions ne se mêlent pas', () => {
    const autre: Question = { type: 'radiogroup', name: 'q2', title: 'Autre', choices: ['x', 'y'], correctAnswer: 'y' };
    let r: Reserve = {};
    r = changerDeType(unique, 'boolean', r).reserve;
    const { question } = parcours(autre, ['boolean', 'radiogroup'], r);
    expect(question).toEqual(autre);
  });
});


const liste: Question[] = ['a', 'b', 'c'].map((n) => ({ type: 'text', name: n, title: n.toUpperCase() }));
const noms = (l: Question[]) => l.map((q) => q.name);

describe('insérer, dupliquer, déplacer, retirer', () => {
  it('insère avant, après, en tête, à la fin', () => {
    const q = questionNeuve('radiogroup', liste, () => 'x');
    expect(q).toEqual({ type: 'radiogroup', name: 'qx', title: '', choices: ['', ''] });
    expect(noms(inserer(liste, 1, q))).toEqual(['a', 'qx', 'b', 'c']);
    expect(noms(inserer(liste, 2, q))).toEqual(['a', 'b', 'qx', 'c']);
    expect(noms(inserer(liste, 0, q))).toEqual(['qx', 'a', 'b', 'c']);
    expect(noms(inserer(liste, 99, q))).toEqual(['a', 'b', 'c', 'qx']);
    expect(noms(liste)).toEqual(['a', 'b', 'c']);
  });

  it('tire un nom neuf qui n’est pas déjà pris', () => {
    const tirages = ['a', 'a', 'z'];
    const pris: Question[] = [{ type: 'text', name: 'qa' }];
    expect(nomNeuf(pris, () => tirages.shift()!)).toBe('qz');
  });

  it('duplique une question juste après elle, sous un nom neuf, sans partager ses choix', () => {
    const l: Question[] = [...liste, { type: 'checkbox', name: 'd', title: 'D', choices: ['x', 'y'], correctAnswer: ['x'] }];
    const { questions, copie } = dupliquerLaQuestion(l, 3, () => 'k');
    expect(noms(questions)).toEqual(['a', 'b', 'c', 'd', 'qk']);
    expect(copie).toEqual({ ...l[3], name: 'qk' });
    (copie.choices as string[]).push('z');
    expect(l[3].choices).toEqual(['x', 'y']);
  });

  it('déplace d’un cran, sans effet aux bords', () => {
    expect(noms(deplacer(liste, 0, 1))).toEqual(['b', 'a', 'c']);
    expect(noms(deplacer(liste, 2, -1))).toEqual(['a', 'c', 'b']);
    expect(noms(deplacer(liste, 0, -1))).toEqual(['a', 'b', 'c']);
    expect(noms(deplacer(liste, 2, 1))).toEqual(['a', 'b', 'c']);
  });

  it('retire', () => {
    expect(noms(retirer(liste, 1))).toEqual(['a', 'c']);
  });
});

describe('l’historique', () => {
  it('annule et rétablit pas à pas ; un geste neuf efface ce qui était à rétablir', () => {
    let h = historiqueNeuf(1);
    h = poser(h, 2, null, 0);
    h = poser(h, 3, null, 10);
    h = annuler(h);
    expect(h.present).toBe(2);
    h = annuler(h);
    expect(h.present).toBe(1);
    expect(annuler(h)).toBe(h);
    h = retablir(h);
    expect(h.present).toBe(2);
    h = poser(h, 9, null, 20);
    expect(h.futur).toEqual([]);
    expect(retablir(h)).toBe(h);
  });

  it('regroupe la frappe d’un même champ, pas celle de deux champs, ni après une pause', () => {
    let h = historiqueNeuf('');
    h = poser(h, 'S', 'titre', 0);
    h = poser(h, 'So', 'titre', 300);
    h = poser(h, 'Soi', 'titre', 600);
    expect(h.passe).toEqual(['']);
    h = poser(h, 'Soit', 'titre', 2000);
    expect(h.passe).toEqual(['', 'Soi']);
    h = poser(h, 'Soit E', 'enonce', 2100);
    expect(h.passe).toEqual(['', 'Soi', 'Soit']);
    expect(annuler(annuler(annuler(h))).present).toBe('');
  });

  it('borne sa profondeur', () => {
    let h = historiqueNeuf(0);
    for (let i = 1; i <= PROFONDEUR_DE_L_HISTORIQUE + 50; i++) h = poser(h, i, null, i * 5000);
    expect(h.passe.length).toBe(PROFONDEUR_DE_L_HISTORIQUE);
  });
});
