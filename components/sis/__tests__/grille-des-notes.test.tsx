import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { useState } from 'react';
import { GrilleDesNotes, ordonner, valeurDeRang, type CarteDeNote } from '../grille-des-notes';

/** **La grille des notes** (0.13.5, 0.13.6) : un en-tête, une ligne par copie, /20 et rang déduits, le tri, les filtres, le clavier, le collage. */
vi.mock('next-intl', () => {
  const t = Object.assign((cle: string) => cle, { has: () => false });
  return { useTranslations: () => t };
});

// Les filtres vivent dans l'adresse ; ici, dans un état local.
vi.mock('@/hooks/use-etat-de-l-ecran', () => ({
  useEtatDeLEcran: (_cle: string, defaut = '') => useState(defaut),
  useListeDeLEcran: () => useState<string[]>([]),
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
  return <GrilleDesNotes cartes={cartes} echelle={{ bareme: 20, min: null, max: null }} correcteurs={[]} onChange={() => {}} onColler={() => {}} onQuitter={() => {}} {...props} />;
}

const notes = () => screen.getAllByRole('textbox').filter((x) => x.getAttribute('aria-label')?.startsWith('notes_note')) as HTMLInputElement[];
const vingt = (nom: string) => screen.getByText(nom).closest('tr')!.querySelector('input[aria-label^="feuille_col_sur20"]') as HTMLInputElement;
const affiche = (x: HTMLInputElement) => x.value || x.placeholder;

describe('GrilleDesNotes', () => {
  beforeEach(() => vi.clearAllMocks());

  it('un seul en-tête, une ligne par copie, une ligne de tête par classe', () => {
    render(<Grille />);
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['', 'notes_eleve', 'notes_note', 'feuille_col_sur20', 'feuille_col_rang']);
    expect(screen.getAllByRole('rowheader').map((h) => h.textContent)).toEqual(['MP*', 'PSI']);
    expect(notes().map((x) => x.value)).toEqual(['14', '', '25']);
  });

  it('trier par note : classe par classe, la plus haute d’abord, puis l’inverse ; par nom', () => {
    render(<Grille cartes={[...cartes, carte('d', 'DAOUDI', 'Driss', 'MP*', '16')]} />);
    const qui = () => notes().map((x) => x.getAttribute('aria-label')?.split(' — ')[1]);
    fireEvent.click(screen.getByTitle('notes_trier_rang'));
    expect(qui()).toEqual(['DAOUDI Driss', 'ALAOUI Amina', 'BENNANI Badr', 'CHERKAOUI Chama']);
    fireEvent.click(screen.getByTitle('notes_trier_rang'));
    expect(qui()).toEqual(['ALAOUI Amina', 'DAOUDI Driss', 'BENNANI Badr', 'CHERKAOUI Chama']);
    fireEvent.click(screen.getByTitle('notes_trier_nom'));
    expect(notes().map((x) => x.value)).toEqual(['14', '', '16', '25']);
  });

  it('la note sur 20 et le rang se déduisent à la frappe, sur l’épreuve entière', () => {
    const { rerender } = render(<Grille echelle={{ bareme: 40, min: null, max: null }} />);
    const ligne = (nom: string) => screen.getByText(nom).closest('tr')!.querySelectorAll('td');
    expect([affiche(vingt('ALAOUI')), ligne('ALAOUI')[4].textContent]).toEqual(['7', '2']);
    expect([affiche(vingt('CHERKAOUI')), ligne('CHERKAOUI')[4].textContent]).toEqual(['12.5', '1']);
    expect(vingt('BENNANI').disabled).toBe(true);
    rerender(<Grille echelle={{ bareme: 40, min: 5, max: 15 }} />);
    expect(affiche(vingt('ALAOUI'))).toBe('5');
    expect(affiche(vingt('CHERKAOUI'))).toBe('15');
    rerender(<Grille echelle={{ bareme: null, min: 5, max: null }} />);
    expect(affiche(vingt('ALAOUI'))).toBe('');
    expect(screen.getByText('erreur_echelle_manquante')).toBeTruthy();
  });

  it('une note sur 20 fixée vaut, épinglée, et les autres s’harmonisent sans elle (0.13.7)', () => {
    const quatre = [...cartes.slice(0, 2), carte('c', 'CHERKAOUI', 'Chama', 'PSI', '20'), carte('d', 'DAOUDI', 'Driss', 'MP*', '2')];
    const onChange = vi.fn();
    const { rerender } = render(<Grille cartes={quatre} echelle={{ bareme: 20, min: 6, max: 16 }} onChange={onChange} />);
    // Sans fixée : 2 → 6, 20 → 16.
    expect(affiche(vingt('DAOUDI'))).toBe('6');
    fireEvent.change(vingt('DAOUDI'), { target: { value: '3' } });
    expect(onChange).toHaveBeenCalledWith('d', 'sur20', '3');
    const fixee = quatre.map((c) => (c.id === 'd' ? { ...c, valeurs: { ...c.valeurs, sur20: '3' } } : c));
    rerender(<Grille cartes={fixee} echelle={{ bareme: 20, min: 6, max: 16 }} onChange={onChange} />);
    expect(vingt('DAOUDI').value).toBe('3');
    expect(screen.getByLabelText('feuille_sur20_fixee')).toBeTruthy();
    // Les autres : 14 → 6, 20 → 16.
    expect(affiche(vingt('ALAOUI'))).toBe('6');
    expect(affiche(vingt('CHERKAOUI'))).toBe('16');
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
    const [copies] = screen.getAllByRole('combobox') as HTMLSelectElement[];
    fireEvent.change(copies, { target: { value: 'sans-note' } });
    expect(notes()).toHaveLength(1);
    fireEvent.change(copies, { target: { value: 'a-corriger' } });
    expect(screen.getByText('CHERKAOUI')).toBeTruthy();
    expect(notes()).toHaveLength(1);
    fireEvent.change(copies, { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'MP*' }));
    expect(notes()).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'PSI' }));
    expect(notes()).toHaveLength(3);
    fireEvent.click(screen.getByRole('button', { name: 'PSI' }));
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

  it('l’ordre : virgule lue, absent et vide en bas ; par classe, ou sur toute l’épreuve', () => {
    expect(valeurDeRang('9,5')).toBe(9.5);
    expect(valeurDeRang('abs')).toBe(null);
    expect(valeurDeRang('')).toBe(null);
    const notesDe = (cs: CarteDeNote[]) => new Map(cs.map((c) => [c.id, c.valeurs.note]));
    const cs = [carte('x', 'B', 'b', 'PSI', '12'), carte('y', 'A', 'a', 'MP*', 'abs'), carte('z', 'C', 'c', 'MP*', '8')];
    expect(ordonner(cs, 'note:desc', notesDe(cs)).map((c) => c.id)).toEqual(['x', 'z', 'y']);
    expect(ordonner(cs, 'eleve:asc', notesDe(cs)).map((c) => c.id)).toEqual(['x', 'y', 'z']);
    expect(ordonner(cs, 'eleve:asc', notesDe(cs), false).map((c) => c.id)).toEqual(['y', 'x', 'z']);
    expect(ordonner(cs, '', notesDe(cs), true).map((c) => c.id)).toEqual(['x', 'y', 'z']);
  });
});
