/**
 * **L'éditeur, monté** (0.68.1) — insérer avant et après une question,
 * dupliquer, changer de type et revenir : ce que la recette du 18 nov. a
 * demandé, éprouvé par les gestes de l'utilisateur.
 */
import { render, screen, fireEvent, within } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { useState } from 'react';
import { EditeurDeFormulaire, type EtatEdite, type Reglages } from '../editeur-de-formulaire';
import type { Question } from '@/lib/formulaires/questions';

vi.mock('@/hooks/use-preambule', () => ({ usePreambule: () => ({}) }));

const reglages: Reglages = { titre: 'EVN', description: '', prerequis: '', anonyme: false, modifiable: false, correction: 'a_la_fermeture', ouvreLe: '', fermeLe: '' };
const depart: Question[] = [
  { type: 'radiogroup', name: 'q1', title: 'Première', choices: ['a', 'b'], correctAnswer: 'b' },
  { type: 'text', name: 'q2', title: 'Deuxième' },
];

let dernier: EtatEdite;
function Banc() {
  const [e, setE] = useState<EtatEdite>({ questions: depart, reglages, reserve: {} });
  const [focaliser, setFocaliser] = useState<string | null>(null);
  dernier = e;
  return <EditeurDeFormulaire quiz questions={e.questions} reglages={e.reglages} reserve={e.reserve} onChanger={(p) => setE((x) => ({ ...x, ...p }))} focaliser={focaliser} onFocaliser={setFocaliser} />;
}

const enonces = () => dernier.questions.map((q) => q.title);
const question = (i: number) => screen.getAllByRole('listitem').filter((li) => li.hasAttribute('data-question'))[i];

describe('L’éditeur de formulaire', () => {
  it('insère avant et après une question, au type choisi', () => {
    render(<Banc />);
    fireEvent.click(within(question(0)).getByRole('button', { name: 'inserer_apres' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'type_boolean' }));
    expect(dernier.questions.map((q) => q.type)).toEqual(['radiogroup', 'boolean', 'text']);
    expect(enonces()).toEqual(['Première', '', 'Deuxième']);

    fireEvent.click(within(question(0)).getByRole('button', { name: 'inserer_avant' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'type_checkbox' }));
    expect(dernier.questions.map((q) => q.type)).toEqual(['checkbox', 'radiogroup', 'boolean', 'text']);
    expect(new Set(dernier.questions.map((q) => q.name)).size).toBe(4);
  });

  it('porte l’énoncé de la question insérée à la frappe', () => {
    render(<Banc />);
    fireEvent.click(within(question(1)).getByRole('button', { name: 'inserer_avant' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'type_text' }));
    const neuve = dernier.questions[1];
    expect(document.activeElement).toBe(document.querySelector(`[data-question="${neuve.name}"] textarea`));
  });

  it('duplique une question juste après elle', () => {
    render(<Banc />);
    fireEvent.click(within(question(0)).getByRole('button', { name: 'dupliquer_question' }));
    expect(enonces()).toEqual(['Première', 'Première', 'Deuxième']);
    expect(dernier.questions[1]).toMatchObject({ choices: ['a', 'b'], correctAnswer: 'b' });
    expect(dernier.questions[1].name).not.toBe('q1');
  });

  it('change de type et revient sans rien perdre', () => {
    render(<Banc />);
    const type = () => within(question(0)).getAllByRole('combobox')[0];
    fireEvent.change(type(), { target: { value: 'checkbox' } });
    expect(dernier.questions[0]).toMatchObject({ type: 'checkbox', choices: ['a', 'b'], correctAnswer: ['b'] });
    fireEvent.change(type(), { target: { value: 'boolean' } });
    fireEvent.change(type(), { target: { value: 'radiogroup' } });
    expect(dernier.questions[0]).toEqual(depart[0]);
  });

  it('pose les points d’une question, et le barème suit (0.68.2)', () => {
    render(<Banc />);
    // Seule la première question a une bonne réponse : le barème vaut 1.
    expect(screen.getByText('bareme_n')).toBeInTheDocument();
    const champ = within(question(0)).getByPlaceholderText('1');
    fireEvent.change(champ, { target: { value: '2,5' } });
    expect(dernier.questions[0].points).toBe(2.5);
    fireEvent.change(champ, { target: { value: '' } });
    expect(dernier.questions[0].points).toBeUndefined();
    // Une réponse courte sans bonne réponse a son champ, mais ne compte pas au barème.
    expect(within(question(1)).getByPlaceholderText('1')).toBeInTheDocument();
  });

  it('en lecture (0.68.2) : tout se lit, rien ne s’écrit', () => {
    render(<EditeurDeFormulaire quiz questions={depart} reglages={reglages} reserve={{}} onChanger={() => { throw new Error('écrit'); }} focaliser={null} onFocaliser={() => {}} lecture />);
    expect(screen.getByDisplayValue('Première')).toBeDisabled();
    expect(screen.getByDisplayValue('EVN')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'inserer_apres' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'retirer_question' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'type_boolean' })).toBeNull();
  });
});
