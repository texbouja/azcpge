import { describe, expect, it, vi } from 'vitest';

// 0.15.3 : le lien du mot de passe oublié — la langue de la page d'où vient
// la demande, la page qui pose le mot de passe, le courrier.

vi.mock('@/lib/identite/jeton', () => ({ jetonAuNomDe: vi.fn() }));
vi.mock('@/db/client', () => ({ baseSis: () => ({}) }));
vi.mock('@/lib/identite/mode', () => ({ urlDuSocle: () => 'https://az.mpstar.ma', stalwartInterne: () => 'http://stalwart' }));

const { courrierDOubli, langueDuRetour, lienDOubli } = await import('@/lib/identite/oubli');

describe('le mot de passe oublié', () => {
  it('suit la langue de la page de connexion', () => {
    expect(langueDuRetour('https://az.mpstar.ma/api/identite/reset-password/abc?callbackURL=%2Fen%2Flogin')).toBe('en');
    expect(langueDuRetour('https://az.mpstar.ma/api/identite/reset-password/abc?callbackURL=%2Ffr%2Flogin')).toBe('fr');
    expect(langueDuRetour('https://az.mpstar.ma/api/identite/reset-password/abc?callbackURL=%2Fenglish')).toBe('fr');
    expect(langueDuRetour('pas une adresse')).toBe('fr');
  });

  it('mène à la page de l’invitation, titrée pour l’oubli', () => {
    expect(lienDOubli('a b/c', 'fr')).toBe('https://az.mpstar.ma/fr/invitation?jeton=a%20b%2Fc&oubli=1');
  });

  it('le courrier dit l’adresse du centre, le lien, sa durée, et que l’ancien vaut encore', () => {
    const c = courrierDOubli({ prenom: 'Salma', adresse: 'salma.alaoui@mpstar.ma', lien: 'https://x/l' });
    expect(c.sujet).toBe('Nouveau mot de passe — mpstar.ma');
    expect(c.corps).toContain('salma.alaoui@mpstar.ma');
    expect(c.corps).toContain('https://x/l');
    expect(c.corps).toContain('une heure');
    expect(c.corps).toContain('reste valable');
  });
});
