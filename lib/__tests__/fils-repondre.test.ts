import { describe, expect, it } from 'vitest';
import { avisDuFil, destinatairesDuMessage, extrait } from '@/lib/fils/regles';

/** Répondre dans un fil (0.23.1) : le rappel, et qui aviser. */
describe('extrait', () => {
  it('une ligne, sans balisage ni formule', () => {
    expect(extrait('## Question\n\n**Pourquoi** $x^2$ et [ce lien](https://a.b) ?\n> cité')).toBe('Question Pourquoi … et ce lien ? cité');
  });

  it('coupé au mot, suivi de points', () => {
    const e = extrait('un deux trois quatre cinq six sept huit neuf dix onze douze', 30);
    expect(e.endsWith('…')).toBe(true);
    expect(e.length).toBeLessThanOrEqual(31);
    expect(e).toBe('un deux trois quatre cinq six…');
  });
});

describe('destinatairesDuMessage', () => {
  it('chacun une fois, sous la raison la plus forte, jamais qui écrit', () => {
    expect(
      destinatairesDuMessage({ ecrivain: 'a@c', auteurs: ['p@c', 'a@c'], reponduA: 'p@c', cites: ['q@c', 'A@C'] })
    ).toEqual([
      { destinataire: 'q@c', raison: 'mention' },
      { destinataire: 'p@c', raison: 'reponse' },
    ]);
  });

  it('l’auteur seul, comme avant', () => {
    expect(destinatairesDuMessage({ ecrivain: 'a@c', auteurs: ['p@c'], reponduA: null, cites: [] })).toEqual([{ destinataire: 'p@c', raison: 'commentaire' }]);
  });
});

describe('avisDuFil', () => {
  it('dit la raison, le lien, jamais le texte', () => {
    expect(avisDuFil('reponse', 'Séries', 'https://x/y')).toEqual({ sujet: 'Réponse — Séries', corps: 'Réponse — Séries\n\nhttps://x/y' });
    expect(avisDuFil('mention', 'Séries', 'https://x/y').sujet).toBe('Mention — Séries');
  });
});
