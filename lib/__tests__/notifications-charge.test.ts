import { describe, expect, it } from 'vitest';
import { charge } from '@/lib/notifications/charge';

const ORIGINE = 'https://az.mpstar.ma';

describe('charge d’une notification', () => {
  it('porte son texte et un chemin de ce site', () => {
    const c = charge({ titre: 'Appel', texte: 'MP2, 8 h', lien: 'https://az.mpstar.ma/fr/sis?x=1' }, 'a@mpstar.ma', { origine: ORIGINE });
    expect(c).toMatchObject({ kind: 'azcpge', titre: 'Appel', texte: 'MP2, 8 h', lien: '/fr/sis?x=1', adresse: 'a@mpstar.ma' });
    expect(c.compte).toBeUndefined();
  });

  it('refuse un lien d’une autre origine', () => {
    expect(charge({ titre: 't', texte: 'x', lien: 'https://ailleurs.example/' }, 'a@mpstar.ma', { origine: ORIGINE }).lien).toBeNull();
  });

  it('nomme le compte quand le navigateur en sert plusieurs', () => {
    expect(charge({ titre: 't', texte: 'x' }, 'a@mpstar.ma', { origine: ORIGINE, plusieurs: true }).compte).toBe('a@mpstar.ma');
  });

  it('borne le texte', () => {
    const c = charge({ titre: 't'.repeat(500), texte: 'x'.repeat(5000) }, 'a@mpstar.ma', { origine: ORIGINE });
    expect(c.titre.length).toBeLessThanOrEqual(120);
    expect(c.texte.length).toBeLessThanOrEqual(1000);
    expect(JSON.stringify(c).length).toBeLessThan(3000);
  });

  it('porte la notification gardée', () => {
    expect(charge({ titre: 't', texte: 'x' }, 'a@mpstar.ma', { origine: ORIGINE, id: 42 }).id).toBe(42);
  });

  it('regroupe par compte et par sujet', () => {
    expect(charge({ titre: 't', texte: 'x' }, 'a@mpstar.ma', { origine: ORIGINE, sujet: 'essai' }).tag).toBe('azcpge:a@mpstar.ma:essai');
  });
});
