import { describe, expect, it } from 'vitest';
import { cheminACompter, envoiAUmami, lireVisite } from '@/lib/audimat/collecte';

describe('la collecte de l’audimat', () => {
  it('compte la page sans langue, sans requête ni ancre', () => {
    expect(cheminACompter('/fr/sis/inscriptions/eleves?q=mp2#x')).toBe('/sis/inscriptions/eleves');
    expect(cheminACompter('/fr')).toBe('/');
    expect(cheminACompter('/mail/folder/inbox')).toBe('/mail/folder/inbox');
  });

  it('ne compte ni les pages de passage ni une adresse étrangère', () => {
    for (const c of ['/fr/login', '/auth/callback', '/fr/invitation/abc', '/accueil', '//evil.example/x', 'https://x', 42, null]) {
      expect(cheminACompter(c)).toBeNull();
    }
  });

  it('borne ce que le navigateur dit de lui', () => {
    expect(lireVisite({ chemin: '/fr/lms', precedent: '/fr/mur', ecran: '390x844', langue: 'fr-FR' })).toEqual({
      chemin: '/lms', precedent: '/mur', ecran: '390x844', langue: 'fr-FR',
    });
    expect(lireVisite({ chemin: '/lms', ecran: '<script>', langue: 'x'.repeat(40) })).toEqual({
      chemin: '/lms', precedent: null, ecran: null, langue: null,
    });
    expect(lireVisite({ chemin: '/login' })).toBeNull();
  });

  it('envoie une page vue, la personne en identifiant opaque', () => {
    const v = lireVisite({ chemin: '/sis/audimat', precedent: '/sis' })!;
    expect(envoiAUmami(v, 'site', 'az.mpstar.ma', 'abc123')).toEqual({
      type: 'event',
      payload: { website: 'site', hostname: 'az.mpstar.ma', url: '/sis/audimat', referrer: 'https://az.mpstar.ma/sis', screen: '', language: '', id: 'abc123' },
    });
  });
});
