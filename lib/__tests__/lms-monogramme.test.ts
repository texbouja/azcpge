import { describe, expect, it, vi } from 'vitest';

// 0.02.8 : la marque d'un cours dans la barre repliée — sa matière en deux lettres.

vi.mock('@/i18n/navigation', () => ({ Link: () => null }));
vi.mock('@/stores/settings-store', () => ({ useSettingsStore: () => true }));

const { monogramme } = await import('@/components/lms/lms-sidebar');

describe('le monogramme d’une matière', () => {
  it('deux lettres d’un mot seul', () => {
    expect(monogramme('Mathématiques')).toBe('Ma');
    expect(monogramme('physique')).toBe('Ph');
  });
  it('les initiales de deux mots qui comptent', () => {
    expect(monogramme('Culture arabe et traduction')).toBe('CA');
    expect(monogramme('Sciences de l’ingénieur')).toBe('SI');
  });
});
