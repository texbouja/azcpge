/**
 * **L'import des formulaires** (0.68.3) — le format `azcpge.formulaire`, sa
 * traduction, et les erreurs qu'un modèle doit pouvoir lire pour se corriger.
 */
import { describe, expect, it } from 'vitest';
import { lireLeFichier, lireUnFormulaire } from '@/lib/formulaires/import';
import { corriger, verifierLaDefinition } from '@/lib/formulaires/definition';

const quiz = {
  format: 'azcpge.formulaire',
  version: 1,
  nature: 'quiz',
  titre: 'Normes',
  description: 'Les **normes** usuelles.',
  correction: 'aussitot',
  questions: [
    { type: 'choix_unique', enonce: 'Quel axiome ?', choix: ['Positivité', 'Séparation'], reponse: 'Séparation', points: 2 },
    { type: 'choix_multiple', enonce: 'Fermés ?', choix: ['a', 'b', 'c'], reponse: ['c', 'a'] },
    { type: 'vrai_faux', enonce: 'Toute boule est convexe.', reponse: true },
    { type: 'nombre', enonce: '$|||A|||_1$ ?', reponse: 6, tolerance: 0.01 },
    { type: 'texte_court', nom: 'mot', enonce: 'Le mot ?', reponse: 'norme' },
    { type: 'texte_long', enonce: 'Commentaire', obligatoire: false },
    { type: 'echelle', enonce: 'Difficulté', min: 1, max: 4 },
    { type: 'classement', enonce: 'Ordonner', choix: ['x', 'y'] },
  ],
};

describe('lire un formulaire', () => {
  it('traduit un quiz complet en définition SurveyJS, admise et corrigible', () => {
    const l = lireUnFormulaire(quiz);
    expect(l.ok).toBe(true);
    if (!l.ok) return;
    const { corps, nature } = l.formulaire;
    expect(nature).toBe('quiz');
    expect(corps).toMatchObject({ titre: 'Normes', description: 'Les **normes** usuelles.', correction: 'aussitot', modifiable: false, anonyme: false });
    const q = corps.definition.elements!;
    expect(q.map((x) => [x.type, x.name])).toEqual([
      ['radiogroup', 'q1'], ['checkbox', 'q2'], ['boolean', 'q3'], ['text', 'q4'], ['text', 'mot'], ['comment', 'q5'], ['rating', 'q6'], ['ranking', 'q7'],
    ]);
    expect(q[0]).toMatchObject({ choices: ['Positivité', 'Séparation'], correctAnswer: 'Séparation', points: 2, isRequired: true });
    expect(q[1].correctAnswer).toEqual(['a', 'c']);
    expect(q[2]).toMatchObject({ correctAnswer: true, labelTrue: 'Vrai', labelFalse: 'Faux' });
    expect(q[3]).toMatchObject({ inputType: 'number', correctAnswer: 6, tolerance: 0.01 });
    expect(q[5].isRequired).toBeUndefined();
    expect(q[6]).toMatchObject({ rateMin: 1, rateMax: 4 });
    expect(verifierLaDefinition(corps.definition)).toEqual({ ok: true });
    // Une copie juste vaut 20, par la correction du serveur.
    expect(corriger(corps.definition, { q1: 'Séparation', q2: ['a', 'c'], q3: true, q4: '6,005', mot: 'norme' })).toMatchObject({ note: 20, bareme: 6 });
  });

  it('un sondage de restauration : des cases, pas de bonne réponse, modifiable par défaut', () => {
    const l = lireUnFormulaire({
      format: 'azcpge.formulaire', version: 1, nature: 'sondage', titre: 'Réservations du 30 novembre au 5 décembre', ouvre_le: '2026-11-24T20:30', ferme_le: '2026-11-26T19:00',
      questions: [{ type: 'choix_multiple', nom: 'lundi_30_11', enonce: 'Lundi 30 novembre', choix: ['Petit-déjeuner', 'Déjeuner', 'Dîner'] }],
    });
    expect(l).toMatchObject({ ok: true, formulaire: { nature: 'sondage', corps: { modifiable: true, ouvreLe: '2026-11-24T20:30', fermeLe: '2026-11-26T19:00' } } });
    if (l.ok) expect(l.formulaire.corps.definition.elements![0]).toEqual({ type: 'checkbox', name: 'lundi_30_11', title: 'Lundi 30 novembre', choices: ['Petit-déjeuner', 'Déjeuner', 'Dîner'] });
  });

  it('dit chaque erreur avec son chemin', () => {
    const l = lireUnFormulaire({
      format: 'azcpge.formulaire', version: 1, nature: 'quiz', titre: 'Fautif', ferme_le: '2026-13-01',
      questions: [
        { type: 'choix_unique', enonce: 'A ?', choix: ['x', 'y'], reponse: 'z' },
        { type: 'nombre', enonce: 'B ?', reponse: '6' },
        { type: 'vrai_faux', enonce: 'C ?', reponses: true },
        { type: 'texte_long', enonce: 'D', points: 2 },
        { type: 'choix_multiple', enonce: 'E', choix: ['a', 'a'] },
        { type: 'qcm', enonce: 'F' },
      ],
    });
    expect(l.ok).toBe(false);
    if (l.ok) return;
    expect(l.erreurs).toEqual([
      'ferme_le : au format « AAAA-MM-JJTHH:MM »',
      'questions[0].reponse : « z » n’est pas parmi les choix',
      'questions[1].reponse : un nombre (un point décimal, pas de guillemets)',
      'questions[2].reponses : clé inconnue',
      'questions[3].points : sans bonne réponse, la question ne compte pas',
      'questions[4].choix : deux choix identiques',
      'questions[5].type : l’un de : choix_unique, choix_multiple, vrai_faux, nombre, texte_court, texte_long, echelle, classement',
    ]);
  });

  it('refuse ce qui n’est pas de sa nature', () => {
    const l = lireUnFormulaire({ format: 'azcpge.formulaire', version: 1, nature: 'sondage', titre: 'S', anonyme: true, description: 'non', questions: [{ type: 'vrai_faux', enonce: 'X', reponse: true }] });
    expect(l.ok).toBe(false);
    if (!l.ok) expect(l.erreurs).toEqual(['description : réservé à un quiz', 'questions[0].reponse : un sondage n’a pas de bonne réponse']);
  });

  it('exige le format et la version, sauf dans une liste qui les porte', () => {
    expect(lireUnFormulaire({ nature: 'quiz', titre: 'T', questions: [{ type: 'texte_long', enonce: 'x' }] })).toMatchObject({ ok: false, erreurs: ['format : doit valoir « azcpge.formulaire »', 'version : doit valoir 1'] });
    expect(lireUnFormulaire({ nature: 'quiz', titre: 'T', questions: [{ type: 'texte_long', enonce: 'x' }] }, true).ok).toBe(true);
  });
});

describe('lire un fichier', () => {
  it('un formulaire, ou une liste qui porte le format', () => {
    expect(lireLeFichier(JSON.stringify(quiz))).toMatchObject({ ok: true, formulaires: [{ enveloppe: false }] });
    const liste = lireLeFichier(JSON.stringify({ format: 'azcpge.formulaire', version: 1, formulaires: [{ ...quiz, format: undefined, version: undefined }, quiz] }));
    expect(liste).toMatchObject({ ok: true });
    if (liste.ok) expect(liste.formulaires.map((f) => lireUnFormulaire(f.brut, f.enveloppe).ok)).toEqual([true, true]);
  });

  it('dit un JSON illisible, une enveloppe fautive', () => {
    expect(lireLeFichier('{ "titre": ')).toMatchObject({ ok: false });
    expect(lireLeFichier(JSON.stringify({ formulaires: [quiz] }))).toEqual({ ok: false, erreur: 'format : doit valoir « azcpge.formulaire », version 1' });
  });
});
