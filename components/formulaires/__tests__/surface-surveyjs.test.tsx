/**
 * **Une copie en cours ne se recrée jamais** (0.68.1) — le battement de
 * l'essai : un re-rendu d'en haut recréait le modèle SurveyJS, vide.
 */
import { render } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import type { Model } from 'survey-core';

const vus: Model[] = [];
vi.mock('survey-react-ui', () => ({
  Survey: ({ model }: { model: Model }) => {
    vus.push(model);
    return null;
  },
}));
vi.mock('survey-core/survey-core.fontless.min.css', () => ({}));

import SurfaceSurveyJS from '../surface-surveyjs';

const definition = () => ({ elements: [{ type: 'radiogroup', name: 'q1', title: 'Module', choices: ['$|z|$', '$z^2$'] }, { type: 'text', name: 'q2', title: 'Nombre' }] });
const props = { lecture: false, langue: 'fr', macros: {}, libelleEnvoyer: 'Envoyer', onEnvoyer: async () => true };

describe('SurfaceSurveyJS', () => {
  it('garde son modèle et la copie sur un re-rendu à contenu égal', () => {
    vus.length = 0;
    const { rerender } = render(<SurfaceSurveyJS definition={definition()} {...props} />);
    const premier = vus.at(-1)!;
    premier.setValue('q1', '$|z|$');
    rerender(<SurfaceSurveyJS definition={definition()} {...props} macros={{}} onEnvoyer={async () => true} />);
    expect(vus.at(-1)).toBe(premier);
    expect(vus.at(-1)!.getValue('q1')).toBe('$|z|$');
  });

  it('reprend les réponses données quand le contenu change', () => {
    vus.length = 0;
    const { rerender } = render(<SurfaceSurveyJS definition={definition()} {...props} />);
    vus.at(-1)!.setValue('q2', '6');
    const change = definition();
    change.elements[0].title = 'Module de $z$';
    rerender(<SurfaceSurveyJS definition={change} {...props} />);
    const second = vus.at(-1)!;
    expect(second.getQuestionByName('q1').title).toBe('Module de $z$');
    expect(second.getValue('q2')).toBe('6');
  });

  it('les macros qui arrivent ne recréent pas le modèle', () => {
    vus.length = 0;
    const d = definition();
    const { rerender } = render(<SurfaceSurveyJS definition={d} {...props} />);
    const premier = vus.at(-1)!;
    premier.setValue('q2', '3');
    rerender(<SurfaceSurveyJS definition={d} {...props} macros={{ '\\K': '\\mathbb{K}' }} />);
    expect(vus.at(-1)).toBe(premier);
    expect(premier.getValue('q2')).toBe('3');
  });
});
