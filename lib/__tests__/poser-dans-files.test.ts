import { describe, expect, it } from 'vitest';
import { lireLeChemin } from '@/lib/taches/poser-dans-files';

/** **Poser dans Files** (0.64) : un chemin sous la racine des sujets, et rien d'autre. */
describe('le chemin', () => {
  it('une matière, un sujet, un fichier connu', () => {
    expect(lireLeChemin('Mathématiques/X-ENS 2026 — Math A/Sujet.md')).toEqual({ dossiers: ['Mathématiques', 'X-ENS 2026 — Math A'], nom: 'Sujet.md', type: 'text/markdown' });
    expect(lireLeChemin('Mathématiques/X/Énoncé original.pdf')?.type).toBe('application/pdf');
  });

  it('ni remontée, ni fichier à la racine, ni type inconnu', () => {
    expect(lireLeChemin('../Programmes/x.md')).toBeNull();
    expect(lireLeChemin('Mathématiques/../../x.md')).toBeNull();
    expect(lireLeChemin('Sujet.md')).toBeNull();
    expect(lireLeChemin('Mathématiques/X/script.sh')).toBeNull();
  });
});
