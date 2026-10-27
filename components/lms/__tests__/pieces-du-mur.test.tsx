import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

/** Les pièces jointes d'un article : un PDF se lit aussi dans la liseuse (27 oct.). */
vi.mock('@/components/lms/lecture-pdf', () => ({
  estUnPdf: (p: { nom: string }) => /\.pdf$/i.test(p.nom),
  LecturePdf: ({ titre }: { titre: string }) => <div role="dialog">{titre}</div>,
}));

import { ListeDesPieces } from '../pieces-du-mur';

describe('les pièces jointes', () => {
  it('un PDF porte l’œil, qui ouvre la liseuse ; les autres se téléchargent seulement', () => {
    render(<ListeDesPieces genre="article" id="a1" fichiers={[{ nom: 'cours.pdf', taille: 10 }, { nom: 'notes.md', taille: 5 }]} />);

    const yeux = screen.getAllByRole('button', { name: 'mur_piece_lire' });
    expect(yeux).toHaveLength(1);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    fireEvent.click(yeux[0]);
    expect(screen.getByRole('dialog')).toHaveTextContent('cours');
  });
});
