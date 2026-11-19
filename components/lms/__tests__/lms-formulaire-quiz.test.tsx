import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * **La fenêtre *Publier*, catégorie *Quiz*** (0.68.4) : *Éditer* n'y paraît
 * que pour un quiz ; une activité choisit parmi les catégories de *Mes
 * cours* et garde sa matière ; un quiz publié naît d'abord en fichier.
 */
vi.mock('next-intl', () => ({ useTranslations: () => Object.assign((key: string) => key, { has: () => true }), useLocale: () => 'fr' }));
vi.mock('katex/dist/katex.min.css', () => ({}));
vi.mock('@/components/lms/editeur/editeur.css', () => ({}));
vi.mock('@/components/scan/bouton-scanner', () => ({ BoutonScanner: () => null }));
vi.mock('@/components/lms/depuis-contenu', () => ({ DepuisContenu: () => null }));
vi.mock('@/components/files/depuis-fichiers', () => ({ DepuisFichiers: () => null }));
vi.mock('@/components/lms/champ-des-droits', () => ({ ChampDesDroits: () => null }));
vi.mock('@/lib/auth/active-account-slot', () => ({ getActiveAccountSlotHeaders: () => ({}) }));
vi.mock('@/stores/auth-store', () => ({ useAuthStore: (f: (s: unknown) => unknown) => f({ client: { uploadBlob: vi.fn() } }) }));
const appels = vi.hoisted(() => [] as Array<{ url: string; corps: unknown }>);
vi.mock('@/lib/browser-navigation', () => ({
  apiFetch: vi.fn(async (url: string, init?: { body?: string }) => {
    appels.push({ url, corps: init?.body ? JSON.parse(init.body) : null });
    if (url === '/api/lms/contenu/quiz') return { ok: true, json: async () => ({ id: 'fichier-1' }) };
    return { ok: true, json: async () => ({ id: 'pub-1' }) };
  }),
}));

import { LmsFormulaire } from '../lms-formulaire';

const categories = [
  { id: 'cours', nom: 'Cours' },
  { id: 'exercices', nom: 'Exercices' },
  { id: 'quiz', nom: 'Quiz' },
  { id: 'nature-ds', nom: 'Devoirs surveillés', nature: 'ds' },
];
const quiz = {
  format: 'azcpge.formulaire',
  version: 1,
  nature: 'quiz',
  titre: 'Normes',
  description: 'Les normes usuelles.',
  questions: [{ type: 'vrai_faux', enonce: 'Toute boule est convexe.', reponse: true, points: 2 }],
};

const monter = (portee: object) =>
  render(
    <LmsFormulaire
      portee={portee as never}
      matiereId={'genre' in portee && (portee as { genre: string }).genre === 'cours' ? 'mathematiques' : null}
      matieres={[{ id: 'mathematiques', nom: 'Mathématiques' }]}
      categories={categories}
      cibles={[{ id: 'mp', nom: 'MP' }]}
      ciblesParDefaut={['mp']}
      onFerme={() => undefined}
      onFait={() => undefined}
    />
  );

const choisirLaCategorie = (id: string) => fireEvent.change(screen.getAllByRole('combobox')[0], { target: { value: id } });

beforeEach(() => {
  appels.length = 0;
});

describe('la fenêtre Publier, catégorie Quiz', () => {
  it('Éditer et Charger un fichier ne paraissent que pour un quiz', () => {
    monter({ genre: 'cours', classeId: 'mp', matiereId: 'mathematiques' });
    expect(screen.queryByText('quiz_editer')).not.toBeInTheDocument();
    choisirLaCategorie('quiz');
    expect(screen.getByText('quiz_editer')).toBeInTheDocument();
    expect(screen.getByText('quiz_charger')).toBeInTheDocument();
    choisirLaCategorie('cours');
    expect(screen.queryByText('quiz_editer')).not.toBeInTheDocument();
  });

  it('une activité choisit parmi les catégories de Mes cours, et garde sa matière', () => {
    monter({ genre: 'cohorte', id: 'k1' });
    const [categorie, matiere] = screen.getAllByRole('combobox');
    expect([...categorie.querySelectorAll('option')].map((o) => o.textContent)).toEqual(['Cours', 'Exercices', 'Quiz']);
    expect([...matiere.querySelectorAll('option')].map((o) => o.textContent)).toContain('Mathématiques');
  });

  it('pas de quiz entre professeurs', () => {
    monter({ genre: 'espace', id: 'e1' });
    expect([...screen.getAllByRole('combobox')[0].querySelectorAll('option')].map((o) => o.textContent)).toEqual(['Cours', 'Exercices']);
  });

  it('un fichier chargé remplit le titre et la description ; publier crée le fichier, puis la publication qui le porte', async () => {
    monter({ genre: 'cours', classeId: 'mp', matiereId: 'mathematiques' });
    choisirLaCategorie('quiz');
    const publier = screen.getAllByRole('button').find((b) => b.getAttribute('type') === 'submit')!;
    expect(publier).toBeDisabled();

    const fichier = new File([JSON.stringify(quiz)], 'normes.json', { type: 'application/json' });
    Object.defineProperty(fichier, 'text', { value: async () => JSON.stringify(quiz) });
    fireEvent.change(document.querySelector('input[accept*=".zip"]')!, { target: { files: [fichier] } });

    expect(await screen.findByDisplayValue('Normes')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Les normes usuelles.')).toBeInTheDocument();
    expect(screen.getByText('quiz_resume')).toBeInTheDocument();
    expect(publier).not.toBeDisabled();

    fireEvent.click(publier);
    await waitFor(() => expect(appels.map((a) => a.url)).toEqual(['/api/lms/contenu/quiz', '/api/lms/publications']));
    const [fichierCree, publication] = appels;
    expect(fichierCree.corps).toMatchObject({ nom: 'Normes' });
    expect(JSON.parse((fichierCree.corps as { texte: string }).texte)).toMatchObject({ format: 'azcpge.formulaire', nature: 'quiz', titre: 'Normes', questions: [{ type: 'vrai_faux', reponse: true, points: 2 }] });
    expect(publication.corps).toMatchObject({ categorieId: 'quiz', quiz: 'fichier-1', titre: 'Normes', classeIds: ['mp'] });
  });

  it('un fichier à plusieurs quiz : on en choisit un', async () => {
    monter({ genre: 'cours', classeId: 'mp', matiereId: 'mathematiques' });
    choisirLaCategorie('quiz');
    const sans = (titre: string) => ({ ...quiz, format: undefined, version: undefined, titre });
    const texte = JSON.stringify({ format: 'azcpge.formulaire', version: 1, formulaires: [sans('Premier'), sans('Second')] });
    const fichier = new File([texte], 'deux.json');
    Object.defineProperty(fichier, 'text', { value: async () => texte });
    fireEvent.change(document.querySelector('input[accept*=".zip"]')!, { target: { files: [fichier] } });
    fireEvent.click(await screen.findByText('Second'));
    expect(screen.getByDisplayValue('Second')).toBeInTheDocument();
    expect(screen.queryByText('Premier')).not.toBeInTheDocument();
  });

  it('un quiz fautif ne part pas : ses erreurs se disent', async () => {
    monter({ genre: 'cours', classeId: 'mp', matiereId: 'mathematiques' });
    choisirLaCategorie('quiz');
    const fautif = { ...quiz, questions: [{ type: 'choix_unique', enonce: 'A ?', choix: ['x', 'y'] }, { type: 'vrai_faux', enonce: 'B', reponse: true }] };
    const fichier = new File([JSON.stringify(fautif)], 'q.json');
    Object.defineProperty(fichier, 'text', { value: async () => JSON.stringify(fautif) });
    fireEvent.change(document.querySelector('input[accept*=".zip"]')!, { target: { files: [fichier] } });
    await screen.findByDisplayValue('Normes');
    // Le titre effacé : la règle de l'import le réclame.
    fireEvent.change(screen.getByDisplayValue('Normes'), { target: { value: ' ' } });
    fireEvent.submit(document.querySelector('form')!);
    expect(await screen.findByText('titre : manquant')).toBeInTheDocument();
    expect(appels).toEqual([]);
  });
});
