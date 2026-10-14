import { describe, expect, it } from 'vitest';
import { avisDeCommentaire } from '@/lib/fils/regles';

/** L'avis d'un commentaire (0.34.5) : de quoi il parle et le lien, jamais son texte en Markdown. */
describe('avisDeCommentaire', () => {
  it('le sujet et le lien, seuls', () => {
    expect(avisDeCommentaire('Séries entières', 'https://az.mpstar.ma/lms/blog/b1')).toEqual({
      sujet: 'Commentaire — Séries entières',
      corps: 'Commentaire — Séries entières\n\nhttps://az.mpstar.ma/lms/blog/b1'
    });
  });
});
