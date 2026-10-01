import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { normaliser, proposer } from '@/lib/lms/recherche-programme';
import { programmesDuCours } from '@/lib/lms/programmes';

const maths = programmesDuCours('mathematiques', 'MP', join(process.cwd(), 'data', 'programmes'))[0].entrees;
const physique = programmesDuCours('physique', 'MPSI', join(process.cwd(), 'data', 'programmes'))[0].entrees;

describe('chercher dans un programme', () => {
  it('compare sans accents, sans casse, sans LaTeX', () => {
    expect(normaliser('Groupe monogène')).toBe('groupe monogene');
    expect(normaliser('Anneau $\\mathbb{Z}/n\\mathbb{Z}$.')).toBe('anneau z/nz');
  });

  it('trouve une notion par ses mots, dans le désordre', () => {
    const p = proposer(maths, 'monogene groupe');
    expect(p[0].texte).toMatch(/monogène/);
  });

  it('trouve une formule écrite simplement', () => {
    expect(proposer(maths, 'anneau Z/nZ').some((e) => e.texte.includes('\\mathbb{Z}/n\\mathbb{Z}'))).toBe(true);
  });

  it('propose le titre avant les notions qu’il contient', () => {
    const p = proposer(maths, 'reduction');
    expect(p[0].genre).toBe('titre');
  });

  it('trouve les notions d’un chapitre par le nom du chapitre', () => {
    const p = proposer(physique, 'optique', 20);
    expect(p.some((e) => e.genre === 'notion')).toBe(true);
  });

  it('ne propose rien pour une frappe vide, au plus ce qu’on demande', () => {
    expect(proposer(maths, '  ')).toEqual([]);
    expect(proposer(maths, 'e', 5)).toHaveLength(5);
  });
});
