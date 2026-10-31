import { describe, expect, it, vi } from 'vitest';

vi.mock('@/db/client', () => ({ baseSis: () => ({}) }));
vi.mock('@/lib/notifications/envoi', () => ({ notifier: vi.fn() }));
vi.mock('@/lib/logger', () => ({ logger: { warn: vi.fn() } }));

const { lienDAvis } = await import('@/lib/notifications/aux-eleves');
const { envoiAUmami, lireVisite } = await import('@/lib/audimat/collecte');

// Une arrivée par un avis se compte (0.04.8) : le lien la marque, l'audimat
// la garde — sans rien d'autre de la requête.
describe('le marqueur d’un avis', () => {
  it('s’ajoute au lien, avec ou sans requête', () => {
    expect(lienDAvis('/mur/annonces/a1')).toBe('/mur/annonces/a1?depuis=avis');
    expect(lienDAvis('https://az.mpstar.ma/lms/cours/c1/maths?x=1')).toBe('https://az.mpstar.ma/lms/cours/c1/maths?x=1&depuis=avis');
  });

  it('l’audimat le garde, seul, et compte la même page', () => {
    const v = lireVisite({ chemin: '/fr/mur/annonces/a1', avis: true });
    expect(v).toMatchObject({ chemin: '/mur/annonces/a1', avis: true });
    expect(envoiAUmami(v!, 's', 'az.mpstar.ma', 'p').payload.url).toBe('/mur/annonces/a1?depuis=avis');
    const sans = lireVisite({ chemin: '/fr/mur/annonces/a1', avis: 'oui' });
    expect(sans).not.toHaveProperty('avis');
    expect(envoiAUmami(sans!, 's', 'az.mpstar.ma', 'p').payload.url).toBe('/mur/annonces/a1');
  });
});
