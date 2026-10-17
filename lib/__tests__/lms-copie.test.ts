import { describe, expect, it } from 'vitest';
import { empreinte, geste } from '@/lib/lms/copie';

/** **La copie de Files** (0.61) : la nuit ne remplace que ce que personne n'a touché. */
describe('le geste de la nuit', () => {
  const v1 = 'texte du dépôt, v1';
  const v2 = 'texte du dépôt, v2';
  const corrige = 'texte corrigé sur la plateforme';

  it('absent de Files : le poser', () => {
    expect(geste(v1, null, null)).toBe('poser');
  });

  it('identique au dépôt : rien à poser', () => {
    expect(geste(v1, v1, empreinte(v1))).toBe('aligner');
    expect(geste(v1, v1, null)).toBe('aligner');
  });

  it('personne n’y a touché, le dépôt a changé : le remplacer', () => {
    expect(geste(v2, v1, empreinte(v1))).toBe('remplacer');
  });

  it('corrigé sur la plateforme : le garder', () => {
    expect(geste(v1, corrige, empreinte(v1))).toBe('garder');
  });

  it('corrigé, et le dépôt a changé : le garder, et le dire', () => {
    expect(geste(v2, corrige, empreinte(v1))).toBe('conflit');
  });

  it('posé avant l’empreinte, et différent : le dépôt a avancé, personne n’a pu le corriger', () => {
    expect(geste(v2, v1, null)).toBe('remplacer');
  });
});

describe('ce que le journal dit d’une correction', async () => {
  const { trace } = await import('@/lib/taches/tenir-la-copie');
  it('quand, et la première ligne qui diffère', () => {
    expect(trace({ modified: '2026-10-17T20:01:00Z' }, 'a\nb\nc', 'a\nB\nc')).toBe(' le 2026-10-17T20:01:00Z (ligne 2)');
    expect(trace(undefined, 'a\nb', 'a\nb\nc')).toBe(' (ligne 3, longueur)');
  });
});
