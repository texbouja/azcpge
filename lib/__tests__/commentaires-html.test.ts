import { describe, expect, it } from 'vitest';
import { sansCommentaires } from '@/lib/sis/commentaires-html';

// 6 nov. 2026 : un commentaire HTML ne s'affiche pas.
describe('les commentaires HTML', () => {
  it('se retirent, sur une ligne ou sur plusieurs, en bloc ou en ligne', () => {
    expect(sansCommentaires('<!-- **Titre**\n\n(Oral) -->\n\nExercice')).toBe('\n\nExercice');
    expect(sansCommentaires('a <!--Question 4 …--> b')).toBe('a  b');
  });
  it('le code garde les siens', () => {
    expect(sansCommentaires('`<!-- x -->` et <!-- y -->')).toBe('`<!-- x -->` et ');
    expect(sansCommentaires('```html\n<!-- x -->\n```\n<!-- y -->z')).toBe('```html\n<!-- x -->\n```\nz');
  });
  it('un commentaire jamais fermé cache la suite', () => {
    expect(sansCommentaires('a <!-- b\nc')).toBe('a ');
  });
  it('sans commentaire, rien ne change', () => {
    expect(sansCommentaires('a < b et c -- d')).toBe('a < b et c -- d');
  });
});
