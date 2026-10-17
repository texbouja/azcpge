import type { FichierDeFiles } from '@/lib/lms/temoignages';

/** **Un recueil de Files, en miniature** (0.62) : deux sessions, ce que l'écran en lit, et ce qu'il ignore. */
const paragraphe = (n: number) => `Paragraphe ${n}. ` + 'Les oraux se préparent dans la durée, une planche après l’autre. '.repeat(4);

export const ANNEES: { annee: string; fichiers: FichierDeFiles[] }[] = [
  {
    annee: '2025',
    fichiers: [
      {
        id: 'n25ap',
        nom: 'Avant-propos.md',
        texte: '---\nsession: 2025\ntitre: Retour sur les oraux 2025\nauteur:\n  - Adam Bennaceur\n  - Yassine Kamal\ncontributeurs:\n  - Ayoub Saoud — École polytechnique\n---\n\nChers lecteurs,\n',
      },
      {
        id: 'n4',
        nom: 'Maths X — 04.md',
        texte: '---\nmatiere: mathematiques\nsession: 2025\nconcours: X\nepreuve: Maths X\nnumero: 4\nchapitres:\n  - Topologie des espaces vectoriels normés\n---\n\nSoit $E$ un espace vectoriel normé.\n\n> [!temoignage]- 15/20\n> Bien passé.\n',
      },
      { id: 'n25p', nom: 'Physique X — 01.md', texte: '---\nmatiere: physique\nsession: 2025\nconcours: X\nepreuve: Physique X\nnumero: 1\n---\n\nUn pendule.\n' },
    ],
  },
  {
    annee: '2026',
    fichiers: [
      {
        id: 'n26ap',
        nom: 'Avant-propos.md',
        texte: `---\nsession: 2026\ntitre: Retour sur les oraux X–ENS 2026 — Filière MP\nauteur: ABOUSSIKINE Mouad\ncontributeurs:\n  - ABOUSSIKINE Mouad — École polytechnique\n  - BAKHOUYA Mehdi — Lycée Louis-le-Grand\n---\n\n${[1, 2, 3, 4, 5].map(paragraphe).join('\n\n')}\n`,
      },
      {
        id: 'n26x',
        nom: 'Maths X — 01.md',
        texte: '---\nmatiere: mathematiques\nsession: 2026\nconcours: X\nepreuve: Maths X\nnumero: 1\nchapitres:\n  - Matrices\n---\n\nSoit $A \\in \\mathcal{M}_n(\\mathbb{Z})$.\n\n> [!temoignage]- 16/20\n> Souriant.\n\n> [!temoignage]- 12/20\n> Difficile.\n',
      },
      {
        id: 'n26l',
        nom: 'Maths L — 01.md',
        texte: '---\nmatiere: mathematiques\nsession: 2026\nconcours: ENS\nepreuve: Maths L\nnumero: 1\nchapitres:\n  - Variables aléatoires discrètes\n---\n\nCalculer l’espérance conditionnelle de $X$.\n',
      },
      { id: 'n26n', nom: 'Notes.md', texte: 'Des notes, sans en-tête.' },
    ],
  },
  { annee: 'Brouillons', fichiers: [] },
];
