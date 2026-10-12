import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/sis/courrier', () => ({ expedierCourrier: vi.fn() }));

import { courrierDOuverture, origineDuRetour } from '@/lib/identite/overleaf-eleves';

describe('Overleaf pour les élèves — le courrier (0.07.1)', () => {
  it('l’adresse de l’atelier se lit sur le retour OIDC', () => {
    expect(origineDuRetour('https://tex.exemple.ma/oidc/login/callback')).toBe('https://tex.exemple.ma');
    expect(origineDuRetour(null)).toBeNull();
    expect(origineDuRetour('pas une adresse')).toBeNull();
  });

  it('dit l’atelier, Se connecter, et le compte du centre', () => {
    const { sujet, corps } = courrierDOuverture('Amina', 'https://tex.exemple.ma');
    expect(sujet).toContain('Overleaf');
    expect(corps).toContain('Bonjour Amina,');
    expect(corps).toContain('https://tex.exemple.ma');
    expect(corps).toContain('« Se connecter »');
    expect(corps).toContain('compte du centre');
  });
});
