import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * **Les réglages d'un autre compte** (0.41, lot 4, transposé de l'amont
 * #1185) : sur un poste de salle, le compte suivant ne voit ni ne reprend
 * sous son nom les réglages et les modèles du précédent.
 */
const apiFetch = vi.hoisted(() => vi.fn());
vi.mock('@/lib/browser-navigation', () => ({ apiFetch }));

import { useSettingsStore } from '../settings-store';
import { useTemplateStore } from '../template-store';

const A = ['a@mpstar.ma', 'https://az.mpstar.ma'] as const;
const B = ['b@mpstar.ma', 'https://az.mpstar.ma'] as const;
const reponse = (corps: unknown, status = 200) => new Response(JSON.stringify(corps), { status, headers: { 'Content-Type': 'application/json' } });
const modele = { id: 't1', name: 'Convocation de A', subject: 'Conseil', body: 'Texte de A', category: '', variables: [], createdAt: '', updatedAt: '' };

describe('le propriétaire des réglages du navigateur', () => {
  beforeEach(async () => {
    apiFetch.mockReset();
    localStorage.clear();
    useSettingsStore.getState().disableSync();
    useSettingsStore.getState().resetToDefaults();
    useTemplateStore.setState({ templates: [], recentTemplateIds: [], deletedTemplateIds: {} });
    // A s'est connecté, a réglé son délai d'envoi et posé un modèle.
    apiFetch.mockResolvedValueOnce(reponse({ settings: { sendDelaySeconds: 30 } }));
    await useSettingsStore.getState().loadFromServer(...A);
    useTemplateStore.setState({ templates: [modele as never] });
  });

  it('un compte neuf repart des défauts, sans le modèle du précédent', async () => {
    expect(useSettingsStore.getState().sendDelaySeconds).toBe(30);
    apiFetch.mockResolvedValueOnce(reponse({ settings: null }));
    await useSettingsStore.getState().loadFromServer(...B);
    expect(useSettingsStore.getState().sendDelaySeconds).toBe(0);
    expect(useTemplateStore.getState().templates).toEqual([]);
  });

  it('des réglages illisibles : rien ne part sous le nom du nouveau compte', async () => {
    apiFetch.mockResolvedValueOnce(reponse({ error: 'indisponible' }, 503));
    await useSettingsStore.getState().loadFromServer(...B);
    useSettingsStore.getState().enableSync(...B);
    useSettingsStore.getState().updateSetting('sendDelaySeconds', 10);
    await useSettingsStore.getState().flushSync();
    expect(apiFetch.mock.calls.filter(([, init]) => (init as RequestInit | undefined)?.method === 'POST' || (init as RequestInit | undefined)?.method === 'PUT')).toHaveLength(0);
  });

  it('le même compte qui revient garde ses réglages', async () => {
    apiFetch.mockResolvedValueOnce(reponse({ settings: null }));
    await useSettingsStore.getState().loadFromServer(...A);
    expect(useSettingsStore.getState().sendDelaySeconds).toBe(30);
    expect(useTemplateStore.getState().templates).toHaveLength(1);
  });
});
