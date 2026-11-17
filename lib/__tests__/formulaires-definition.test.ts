/**
 * **L'épreuve de SurveyJS** (chantier 0.68, lot 1) — ce que la plateforme en
 * attend : vérifier une définition, en ôter les bonnes réponses, corriger au
 * serveur (y compris une réponse numérique à tolérance), rendre les formules
 * par notre markdown-it + KaTeX.
 */
import { describe, expect, it } from 'vitest';
import { Model } from 'survey-core';
import { corriger, sansCorrection, verifierLaDefinition, type Definition } from '@/lib/formulaires/definition';
import { enLigneAvecFormules } from '@/components/lms/texte-en-ligne';

const quiz: Definition = {
  title: 'Suites — quiz',
  pages: [
    {
      elements: [
        { type: 'radiogroup', name: 'q1', title: 'Si $u_{n+1}=2u_n$ et $u_0=1$, alors $u_3=$', choices: ['6', '8', '9'], correctAnswer: '8' },
        { type: 'checkbox', name: 'q2', title: 'Suites convergentes', choices: ['1/n', 'n', '(-1)^n/n'], correctAnswer: ['1/n', '(-1)^n/n'] },
        { type: 'boolean', name: 'q3', title: 'Toute suite bornée converge', correctAnswer: false },
        { type: 'text', name: 'q4', title: '$\\sqrt{2}$ à $10^{-2}$ près', inputType: 'number', correctAnswer: 1.414, tolerance: 0.01 },
        { type: 'comment', name: 'q5', title: 'Commentaire libre' }
      ]
    }
  ]
};

describe('SurveyJS, avant les formulaires', () => {
  it('admet les types de la plateforme, refuse le reste', () => {
    expect(verifierLaDefinition(quiz)).toEqual({ ok: true });
    expect(verifierLaDefinition({ elements: [{ type: 'html', name: 'h', html: '<script>' }] })).toMatchObject({ ok: false, erreur: 'type_refuse' });
    expect(verifierLaDefinition({ elements: [{ type: 'radiogroup', name: 'a', choicesByUrl: { url: 'https://x' } }] })).toMatchObject({ ok: false, erreur: 'propriete_refusee' });
    expect(verifierLaDefinition({ elements: [{ type: 'text', name: 'a' }, { type: 'text', name: 'a' }] })).toMatchObject({ ok: false, erreur: 'nom_double' });
  });

  it('ôte les bonnes réponses et les tolérances de ce que reçoit l’élève', () => {
    const vue = JSON.stringify(sansCorrection(quiz));
    expect(vue).not.toContain('correctAnswer');
    expect(vue).not.toContain('tolerance');
    expect(vue).toContain('Suites convergentes');
  });

  it('corrige au serveur : choix, cases, vrai/faux, nombre à tolérance', () => {
    expect(corriger(quiz, { q1: '8', q2: ['(-1)^n/n', '1/n'], q3: false, q4: '1,41', q5: 'rien' })).toEqual({ total: 4, bonnes: 4, note: 20, parQuestion: { q1: true, q2: true, q3: true, q4: true } });
    const c = corriger(quiz, { q1: '9', q2: ['1/n'], q3: false, q4: 1.5 });
    expect(c.bonnes).toBe(1);
    expect(c.note).toBe(5);
    expect(c.parQuestion).toEqual({ q1: false, q2: false, q3: true, q4: false });
  });

  it('rend les formules par notre markdown et KaTeX', () => {
    const modele = new Model(sansCorrection(quiz));
    modele.onTextMarkdown.add((_, o) => {
      o.html = enLigneAvecFormules(o.text, {});
    });
    const titre = modele.getQuestionByName('q1').locTitle.renderedHtml;
    expect(titre).toContain('katex');
    expect(titre).not.toContain('$u_3$');
  });

  it('garde entier un choix qui porte une barre (module, norme)', () => {
    const module = '$z \\mapsto \\rho\\,|z|$';
    const norme = '$\\max(0, \\|x - a\\| - r)$';
    const d: Definition = { elements: [{ type: 'radiogroup', name: 'q', choices: [module, norme, 'rien'], correctAnswer: norme }] };
    expect(corriger(d, { q: norme })).toMatchObject({ total: 1, bonnes: 1, note: 20 });
    const vus = new Model(sansCorrection(d)).getQuestionByName('q') as unknown as { choices: Array<{ value: unknown; text: string }> };
    expect(vus.choices.map((c) => [c.value, c.text])).toEqual([[module, module], [norme, norme], ['rien', 'rien']]);
  });
});
