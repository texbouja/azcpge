import { act, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

/** **Un fichier quiz ouvert depuis Files** (0.68.4, lot 6) : il s'enregistre ; partagé, il se lit. */
vi.mock('@/lib/auth/active-account-slot', () => ({ getActiveAccountSlotHeaders: () => ({}) }));
vi.mock('@/i18n/navigation', () => ({ useRouter: () => ({ back: vi.fn() }) }));
vi.mock('@/components/taches/depuis-la-liste', () => ({ useDepuisLaListe: () => ({ parametre: () => 'n1' }) }));
const recu = vi.hoisted(() => ({ props: null as null | { lecture?: boolean; enregistrer?: (q: unknown) => Promise<string[]>; initial: { reglages: { titre: string } } } }));
vi.mock('@/components/formulaires/editeur-de-quiz', () => ({
  EditeurDeQuiz: (p: NonNullable<typeof recu.props>) => {
    recu.props = p;
    return <p>éditeur {p.initial.reglages.titre}</p>;
  },
}));
const serveur = vi.hoisted(() => ({ ecriture: true, appels: [] as Array<{ methode: string; corps: unknown }>, put: { ok: true, corps: {} as unknown } }));
vi.mock('@/lib/browser-navigation', () => ({
  apiFetch: vi.fn(async (_url: string, init?: { method?: string; body?: string }) => {
    serveur.appels.push({ methode: init?.method ?? 'GET', corps: init?.body ? JSON.parse(init.body) : null });
    if (init?.method === 'PUT') return { ok: serveur.put.ok, json: async () => serveur.put.corps };
    return { ok: true, json: async () => ({ ecriture: serveur.ecriture, texte: JSON.stringify({ format: 'azcpge.formulaire', version: 1, nature: 'quiz', titre: 'Normes', questions: [{ type: 'vrai_faux', enonce: 'B', reponse: true }] }) }) };
  }),
}));

import { LmsEditeurDuQuiz } from '../lms-editeur-du-quiz';

describe('un fichier quiz ouvert depuis Files', () => {
  it('s’ouvre, et s’enregistre au format ; un refus du serveur se dit', async () => {
    serveur.ecriture = true;
    render(<LmsEditeurDuQuiz titre="Éditeur de quiz" />);
    expect(await screen.findByText('éditeur Normes')).toBeInTheDocument();
    const { enregistrer, initial } = recu.props!;
    expect(recu.props!.lecture).toBe(false);
    await act(async () => expect(await enregistrer!(initial)).toEqual([]));
    const put = serveur.appels.find((a) => a.methode === 'PUT')!;
    expect(JSON.parse((put.corps as { texte: string }).texte)).toMatchObject({ format: 'azcpge.formulaire', titre: 'Normes' });
    serveur.put = { ok: false, corps: { erreurs: ['questions[0].reponse : true ou false'] } };
    await act(async () => expect(await enregistrer!(initial)).toEqual(['questions[0].reponse : true ou false']));
  });

  it('partagé, il se lit sans s’enregistrer', async () => {
    serveur.ecriture = false;
    render(<LmsEditeurDuQuiz titre="Éditeur de quiz" />);
    await screen.findByText('éditeur Normes');
    expect(recu.props!.lecture).toBe(true);
    expect(recu.props!.enregistrer).toBeUndefined();
  });
});
