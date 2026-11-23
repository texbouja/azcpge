import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { useState } from 'react';
import { GrilleDesNotes, ordonner, valeurDeRang, type CarteDeNote } from '../grille-des-notes';

/** **La grille des notes** (0.13.5) : un en-tête, une ligne par copie, les filtres, le clavier, le collage. */
vi.mock('next-intl', () => {
  const t = Object.assign((cle: string) => cle, { has: () => false });
  return { useTranslations: () => t };
});

// Les filtres vivent dans l'adresse ; ici, dans un état local.
vi.mock('@/hooks/use-etat-de-l-ecran', () => ({
  useEtatDeLEcran: (_cle: string, defaut = '') => useState(defaut),
}));

const carte = (id: string, nom: string, prenom: string, classe: string, note = '', erreurs: Record<string, string> = {}): CarteDeNote => ({
  id, source: classe, valeurs: { id, nom, prenom, note, correcteur: '' }, erreurs, nature: 'inchangee',
});

const cartes = [
  carte('a', 'ALAOUI', 'Amina', 'MP*', '14'),
  carte('b', 'BENNANI', 'Badr', 'MP*'),
  carte('c', 'CHERKAOUI', 'Chama', 'PSI', '25', { note: 'note_hors_bareme' }),
];

function Grille(props: Partial<Parameters<typeof GrilleDesNotes>[0]>) {
  return <GrilleDesNotes cartes={cartes} correcteurs={[]} onChange={() => {}} onColler={() => {}} onQuitter={() => {}} {...props} />;
}

const notes = () => screen.getAllByRole('textbox').filter((x) => x.getAttribute('inputmode') === 'decimal') as HTMLInputElement[];

describe('GrilleDesNotes', () => {
  beforeEach(() => vi.clearAllMocks());

  it('un seul en-tête, une ligne par copie, une ligne de tête par classe', () => {
    render(<Grille />);
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['', 'notes_eleve', 'notes_note']);
    expect(screen.getAllByRole('rowheader').map((h) => h.textContent)).toEqual(['MP*', 'PSI']);
    expect(notes().map((x) => x.value)).toEqual(['14', '', '25']);
  });

  it('trier par rang : classe par classe, la plus haute note d’abord, puis par nom', () => {
    render(<Grille cartes={[...cartes, carte('d', 'DAOUDI', 'Driss', 'MP*', '16')]} />);
    fireEvent.click(screen.getByTitle('notes_trier_rang'));
    expect(notes().map((x) => x.getAttribute('aria-label')?.split(' — ')[1])).toEqual(['DAOUDI Driss', 'ALAOUI Amina', 'BENNANI Badr', 'CHERKAOUI Chama']);
    fireEvent.click(screen.getByTitle('notes_trier_nom'));
    expect(notes().map((x) => x.value)).toEqual(['14', '', '16', '25']);
  });

  it('l’ordre se fige pendant la saisie', () => {
    const { rerender } = render(<Grille cartes={cartes} />);
    fireEvent.click(screen.getByTitle('notes_trier_rang'));
    const tapees = cartes.map((c) => (c.id === 'b' ? { ...c, valeurs: { ...c.valeurs, note: '19' } } : c));
    rerender(<Grille cartes={tapees} />);
    expect(notes().map((x) => x.value)).toEqual(['14', '19', '25']);
  });

  it('filtre : sans note, à corriger, la classe, la recherche sans accents', () => {
    render(<Grille />);
    const [classe, copies] = screen.getAllByRole('combobox') as HTMLSelectElement[];
    fireEvent.change(copies, { target: { value: 'sans-note' } });
    expect(notes()).toHaveLength(1);
    fireEvent.change(copies, { target: { value: 'a-corriger' } });
    expect(screen.getByText('CHERKAOUI')).toBeTruthy();
    expect(notes()).toHaveLength(1);
    fireEvent.change(copies, { target: { value: '' } });
    fireEvent.change(classe, { target: { value: 'MP*' } });
    expect(notes()).toHaveLength(2);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'bad' } });
    expect(notes().map((x) => x.getAttribute('aria-label'))).toEqual(['notes_note — BENNANI Badr']);
  });

  it('Entrée descend la colonne, Maj+Entrée la remonte', () => {
    render(<Grille />);
    const [a, b] = notes();
    a.focus();
    fireEvent.keyDown(a, { key: 'Enter' });
    expect(document.activeElement).toBe(b);
    fireEvent.keyDown(b, { key: 'Enter', shiftKey: true });
    expect(document.activeElement).toBe(a);
  });

  it('une colonne collée d’un tableur se répand vers le bas, sans dépasser', () => {
    const onColler = vi.fn();
    render(<Grille onColler={onColler} />);
    fireEvent.paste(notes()[1], { clipboardData: { getData: () => '12\t x\n9,5\n17\n3\n' } });
    expect(onColler).toHaveBeenCalledWith([{ id: 'b', note: '12' }, { id: 'c', note: '9,5' }]);
  });

  it('une valeur seule se colle comme d’habitude', () => {
    const onColler = vi.fn();
    render(<Grille onColler={onColler} />);
    fireEvent.paste(notes()[0], { clipboardData: { getData: () => '13' } });
    expect(onColler).not.toHaveBeenCalled();
  });

  it('le rang : virgule lue, absent et vide en bas, les classes gardées', () => {
    expect(valeurDeRang('9,5')).toBe(9.5);
    expect(valeurDeRang('abs')).toBe(-Infinity);
    expect(valeurDeRang('')).toBe(-Infinity);
    const notesDe = (cs: CarteDeNote[]) => new Map(cs.map((c) => [c.id, c.valeurs.note]));
    const cs = [carte('x', 'B', 'b', 'PSI', '12'), carte('y', 'A', 'a', 'MP*', 'abs'), carte('z', 'C', 'c', 'MP*', '8')];
    expect(ordonner(cs, 'rang', notesDe(cs)).map((c) => c.id)).toEqual(['x', 'z', 'y']);
    expect(ordonner(cs, 'nom', notesDe(cs)).map((c) => c.id)).toEqual(['x', 'y', 'z']);
  });
});
