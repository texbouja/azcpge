/**
 * **La fenêtre d'import** (0.68.3) : elle lit les fichiers et les archives,
 * montre chaque formulaire et ses erreurs, et n'envoie que les valides.
 */
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { strToU8, zipSync } from 'fflate';

const envois: Array<{ url: string; corps: unknown }> = [];
vi.mock('@/lib/browser-navigation', () => ({
  apiFetch: vi.fn(async (url: string, init: { body: string }) => {
    const corps = JSON.parse(init.body) as { formulaires: unknown[] };
    envois.push({ url, corps });
    return new Response(JSON.stringify({ crees: corps.formulaires.map((_, index) => ({ index, id: `f${index}`, titre: 'x' })), refuses: [] }), { status: 201 });
  }),
}));
vi.mock('@/lib/auth/active-account-slot', () => ({ getActiveAccountSlotHeaders: () => ({}) }));

import { ImportDeFormulaires } from '../import-de-formulaires';

const quiz = (titre: string) => ({ format: 'azcpge.formulaire', version: 1, nature: 'quiz', titre, questions: [{ type: 'vrai_faux', enonce: 'Vrai ?', reponse: true }] });
const fichier = (nom: string, contenu: string | Uint8Array) => new File([typeof contenu === 'string' ? contenu : new Uint8Array(contenu).buffer as ArrayBuffer], nom);
const choisir = (fichiers: File[]) => fireEvent.change(document.querySelector('input[type=file]')!, { target: { files: fichiers } });

describe('La fenêtre d’import', () => {
  beforeEach(() => {
    envois.length = 0;
  });

  it('lit, montre les erreurs, n’envoie que les valides', async () => {
    const onImporte = vi.fn();
    render(<ImportDeFormulaires ou={{ espace: 'lms', classeId: 'c1', matiereId: 'maths' }} nature="quiz" onFermer={() => {}} onImporte={onImporte} />);
    choisir([fichier('bon.json', JSON.stringify(quiz('Normes'))), fichier('fautif.json', JSON.stringify({ ...quiz('Faux'), questions: [{ type: 'nombre', enonce: 'x', reponse: '6' }] }))]);
    await screen.findByText('Normes');
    expect(screen.getByText('questions[0].reponse : un nombre (un point décimal, pas de guillemets)')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'import_bouton' }));
    await waitFor(() => expect(onImporte).toHaveBeenCalledWith(1));
    expect(envois[0].url).toBe('/api/formulaires/import');
    expect(envois[0].corps).toMatchObject({ espace: 'lms', classeId: 'c1', matiereId: 'maths', formulaires: [{ enveloppe: false, brut: { titre: 'Normes' } }] });
  });

  it('ouvre une archive, et refuse une autre nature que celle de l’écran', async () => {
    const zip = zipSync({ 'a.json': strToU8(JSON.stringify(quiz('Un'))), 'b.json': strToU8(JSON.stringify(quiz('Deux'))), 'lisez-moi.txt': strToU8('rien') });
    render(<ImportDeFormulaires ou={{ espace: 'mur', categorie: 'restauration' }} nature="sondage" onFermer={() => {}} onImporte={() => {}} />);
    choisir([fichier('lot.zip', zip)]);
    const refus = await screen.findAllByText('nature : ici, un « sondage »');
    expect(refus).toHaveLength(2);
    expect(screen.getByText('lot.zip › a.json')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'import_bouton' })).toBeDisabled();
  });
});
