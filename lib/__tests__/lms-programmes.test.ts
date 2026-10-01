import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { lireLeProgramme, programmesDuCours } from '@/lib/lms/programmes';

const CORPUS = join(process.cwd(), 'data', 'programmes');

const EXEMPLE = `---
id: essai-mp
filiere: [MP, MPI]
matiere: mathematiques
niveau: 2
source: "Annexe"
---

# Programme

## Comment lire ce document

- Une puce de légende, qui n'est pas du programme.

## Structures algébriques usuelles

> L'étude des structures… **Hors programme.** La notion hermitienne.

### a) Compléments sur les groupes

- Intersection de sous-groupes.
- Tout groupe monogène infini est isomorphe à $(\\mathbb{Z}, +)$. Tout groupe
  monogène fini est cyclique.

  **Commentaire.** Une précision.
- Irréductibles de $\\mathbb{C}[X]$.

  **Hors programme.** La démonstration de d'Alembert-Gauss.

  **Limite.** Un autre corps n'est pas un objectif.
- Mouvement d'un référentiel.
  - Reconnaître un mouvement de translation.

\`\`\`mermaid
flowchart TB
- pas une notion
\`\`\`
`;

describe('un programme lu en entrées', () => {
  const lu = lireLeProgramme(EXEMPLE)!;

  it('lit son identité', () => {
    expect(lu.programme).toEqual({ id: 'essai-mp', filiere: ['MP', 'MPI'], matiereId: 'mathematiques', niveau: 2 });
  });

  it('propose titres et notions, avec leur chemin', () => {
    expect(lu.entrees.filter((e) => e.genre === 'titre').map((e) => e.texte)).toEqual(['Structures algébriques usuelles', 'a) Compléments sur les groupes']);
    expect(lu.entrees.find((e) => e.texte === 'Intersection de sous-groupes.')?.chemin).toEqual(['Structures algébriques usuelles', 'a) Compléments sur les groupes']);
  });

  it('rejoint les lignes d’une notion, sans ses intitulés ni ses capacités', () => {
    const textes = lu.entrees.filter((e) => e.genre === 'notion').map((e) => e.texte);
    expect(textes).toContain('Tout groupe monogène infini est isomorphe à $(\\mathbb{Z}, +)$. Tout groupe monogène fini est cyclique.');
    expect(textes).toContain('Mouvement d’un référentiel.'.replace('’', "'"));
    expect(textes.some((t) => t.includes('Reconnaître'))).toBe(false);
  });

  it('écarte la légende, les diagrammes, et le hors programme', () => {
    const textes = lu.entrees.map((e) => e.texte);
    expect(textes.some((t) => t.includes('légende'))).toBe(false);
    expect(textes.some((t) => t.includes('pas une notion'))).toBe(false);
    // Le hors programme ne vit que dans les intitulés : leur texte ne se propose jamais.
    expect(textes.some((t) => t.includes('Alembert'))).toBe(false);
    expect(textes.some((t) => t.includes('hermitienne'))).toBe(false);
  });

  it('garde la notion dont l’intitulé retranche une part : elle reste au programme (guide § 5)', () => {
    const irreductibles = lu.entrees.find((e) => e.texte.startsWith('Irréductibles'));
    expect(irreductibles).toMatchObject({ genre: 'notion', mention: 'limite' });
  });
});

describe('le corpus livré', () => {
  it('couvre maths, physique, chimie, SI et informatique en MPSI et MP', () => {
    for (const matiere of ['mathematiques', 'physique', 'chimie', 'sciences_de_l_ingenieur', 'informatique']) {
      for (const niveau of ['MPSI', 'MP']) {
        const ps = programmesDuCours(matiere, niveau, CORPUS);
        expect(ps.length, `${matiere} ${niveau}`).toBe(1);
        expect(ps[0].entrees.length, `${matiere} ${niveau}`).toBeGreaterThan(10);
      }
    }
  });

  it('ne couvre pas l’ECS', () => {
    expect(programmesDuCours('mathematiques', 'ECS', CORPUS)).toEqual([]);
  });
});
