import { describe, expect, it, vi } from 'vitest';

/** **Les sujets de concours** (0.64) : le filtre et la recherche des cartes. */
vi.mock('katex/dist/katex.min.css', () => ({}));
vi.mock('@/components/lms/editeur/editeur.css', () => ({}));
import { enLigneAvecFormules, sujetTrouve, titreDuSujet, valeursDesSujets } from '../lms-sujets';

const sujet = (concours: string, session: number, epreuve: string, chapitres: string[], filiere: string | null = 'MP') => ({
  fiche: { id: epreuve, matiere: 'mathematiques', concours, filiere, session, epreuve, titre: 'Hausdorffien d’une matrice', resume: null, redacteur: null, chapitres },
  surSite: null,
  fichiers: [],
});

describe('les sujets', () => {
  const sujets = [sujet('X-ENS', 2026, 'Maths A', ['Réduction', 'Topologie']), sujet('CCMP', 2025, 'Maths 1', ['Intégration'], null), sujet('X-ENS', 2025, 'Maths B', ['Réduction'])];

  it('le filtre : concours, filières, sessions de la plus récente, puis chapitres', () => {
    expect(valeursDesSujets(sujets).map((v) => `${v.critere}:${v.valeur}`)).toEqual([
      'concours:CCMP',
      'concours:X-ENS',
      'filiere:MP',
      'session:2026',
      'session:2025',
      'chapitre:Intégration',
      'chapitre:Réduction',
      'chapitre:Topologie',
    ]);
  });

  it('la recherche : chaque mot, sans accents, dans la fiche', () => {
    expect(sujetTrouve(sujets[0], 'hausdorffien 2026')).toBe(true);
    expect(sujetTrouve(sujets[0], 'integration')).toBe(false);
    expect(sujetTrouve(sujets[1], 'integration ccmp')).toBe(true);
  });

  it('le titre : concours · filière · session · épreuve', () => {
    expect(titreDuSujet(sujets[0].fiche)).toBe('X-ENS · MP · 2026 · Maths A');
    expect(titreDuSujet(sujets[1].fiche)).toBe('CCMP · 2025 · Maths 1');
  });

  it('le sous-titre : ses formules rendues, le reste échappé', () => {
    const html = enLigneAvecFormules('Autour de $\\mathrm{O}_n$ & <b>');
    expect(html).toContain('class="katex"');
    expect(html).toContain('&amp; &lt;b&gt;');
    expect(html).not.toContain('$');
  });
});
