import { render, screen, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { CartePersonne } from '../carte-personne';
import type { Ligne } from '@/components/sis/grille';

vi.mock('next-intl', () => ({
  useTranslations: () => (cle: string) => cle,
}));

vi.mock('@/lib/browser-navigation', () => ({
  apiFetch: vi.fn(async () => new Response(JSON.stringify({
    personne: { prenom: 'Amina', nom: 'Alaoui', email: 'amina.alaoui@exemple.ma', mailSecondaire: null, statut: 'eleve' },
    inscription: { classeId: 'c1', statutCursus: null, groupeTp: null },
    compte: 'lie',
    attributs: [],
    aujourdhui: '2026-09-25',
  }), { status: 200, headers: { 'Content-Type': 'application/json' } })),
}));

const ligne: Ligne = {
  id: 'p1', email: 'amina.alaoui@exemple.ma', prenom: 'Amina', nom: 'Alaoui', statut: 'eleve',
  etatInvitation: 'active', mailSecondaire: null, classe: 'MP', classeId: 'c1', annee: '2026-2027',
  statutCursus: null, groupeTp: null, telephone: null, compte: 'lie', roles: [], aSynchroniser: false,
  titre: null, rangAdmission: null, matieres: null,
};

describe('CartePersonne', () => {
  it('une carte dépliée finit de charger sa fiche', async () => {
    const { container } = render(
      <CartePersonne
        ligne={ligne} portee="annuaire" ouverte peutEcrire={false}
        classesDispo={[{ id: 'c1', nom: 'MP', annee: '2026-2027', anneeDeCycle: 2 }]} matieresDispo={[]}
        cochee={false} onCocher={() => {}} enCours={false} onInviter={() => {}} onSynchroniser={() => {}}
        onModifiee={() => {}} onEcrite={() => {}}
      />,
    );
    await waitFor(() => expect(container.querySelector('.animate-spin')).toBeNull());
    expect(screen.getAllByDisplayValue('Amina').length).toBeGreaterThan(0);
  });
});
