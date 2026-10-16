import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * **Les onglets se suivent** (0.01.2, lot 1) : ce qu'un autre onglet écrit se
 * relit, et un vieil onglet ne défait plus, au premier changement, ce qui a
 * été choisi ailleurs — ni dans le navigateur, ni sur le serveur.
 */
const apiFetch = vi.hoisted(() => vi.fn());
vi.mock('@/lib/browser-navigation', () => ({ apiFetch, withBasePath: (p: string) => p }));

import { REGLAGES_REFUSES, useSettingsStore } from '../settings-store';
import { useThemeStore } from '../theme-store';

const A = ['a@mpstar.ma', 'https://az.mpstar.ma'] as const;
const reponse = (corps: unknown, status = 200) => new Response(JSON.stringify(corps), { status, headers: { 'Content-Type': 'application/json' } });
const envois = () => apiFetch.mock.calls.filter(([, init]) => (init as RequestInit | undefined)?.method === 'POST');

/** Ce qu'écrit un autre onglet : la même clé, une autre valeur, et l'événement que le navigateur envoie aux autres. */
function unAutreOngletEcrit(cle: string, changer: (etat: Record<string, unknown>) => void) {
  const stocke = JSON.parse(localStorage.getItem(cle) ?? '{"state":{},"version":0}');
  changer(stocke.state);
  localStorage.setItem(cle, JSON.stringify(stocke));
  window.dispatchEvent(new StorageEvent('storage', { key: cle, storageArea: localStorage }));
}

describe('les onglets se suivent', () => {
  beforeEach(async () => {
    vi.useRealTimers();
    apiFetch.mockReset();
    apiFetch.mockResolvedValue(reponse({ ok: true }));
    localStorage.clear();
    useSettingsStore.getState().disableSync();
    useSettingsStore.getState().resetToDefaults();
    useThemeStore.getState().activateTheme(null);
    useSettingsStore.getState().enableSync(...A);
  });

  it("un réglage changé ailleurs vaut ici, et ne repart pas d'ici", async () => {
    unAutreOngletEcrit('settings-storage', (s) => { s.fontSize = 'large'; });
    expect(useSettingsStore.getState().fontSize).toBe('large');
    await new Promise((r) => setTimeout(r, 2200));
    expect(envois()).toHaveLength(0);
  });

  it('le thème choisi ailleurs vaut ici', async () => {
    unAutreOngletEcrit('theme-storage', (s) => { s.activeThemeId = 'builtin-nord'; });
    expect(useThemeStore.getState().activeThemeId).toBe('builtin-nord');
    expect(document.getElementById('active-theme')?.textContent).toContain('#eceff4');
  });

  it("le changement suivant d'un vieil onglet ne défait pas le choix d'un autre", async () => {
    unAutreOngletEcrit('theme-storage', (s) => { s.activeThemeId = 'builtin-nord'; });
    unAutreOngletEcrit('settings-storage', (s) => { s.fontSize = 'large'; });
    // L'onglet, resté ouvert, change autre chose.
    useSettingsStore.getState().updateSetting('density', 'compact');
    expect(JSON.parse(localStorage.getItem('theme-storage')!).state.activeThemeId).toBe('builtin-nord');
    await vi.waitFor(() => expect(envois()).toHaveLength(1), { timeout: 4000 });
    const envoye = JSON.parse((envois()[0][1] as RequestInit).body as string).settings;
    expect(envoye.fontSize).toBe('large');
    expect(envoye.density).toBe('compact');
  });
});

/** **Rien ne se perd en partant** (0.01.2, lot 2). */
describe('un changement fait juste avant de partir', () => {
  beforeEach(() => {
    apiFetch.mockReset();
    apiFetch.mockResolvedValue(reponse({ ok: true }));
    localStorage.clear();
    useSettingsStore.getState().disableSync();
    useSettingsStore.getState().resetToDefaults();
    useSettingsStore.getState().enableSync(...A);
  });

  it('part aussitôt que la page se cache, et survit à sa fermeture', () => {
    useSettingsStore.getState().updateSetting('fontSize', 'small');
    expect(envois()).toHaveLength(0);
    window.dispatchEvent(new Event('pagehide'));
    expect(envois()).toHaveLength(1);
    const init = envois()[0][1] as RequestInit;
    expect(init.keepalive).toBe(true);
    expect(JSON.parse(init.body as string).settings.fontSize).toBe('small');
  });

  it("une page cachée sans rien en attente n'envoie rien", () => {
    window.dispatchEvent(new Event('pagehide'));
    expect(envois()).toHaveLength(0);
  });
});

/** **L'interrupteur tient** (0.01.2, lot 3). */
describe('la synchronisation éteinte', () => {
  beforeEach(async () => {
    apiFetch.mockReset();
    apiFetch.mockResolvedValue(reponse({ ok: true }));
    localStorage.clear();
    useSettingsStore.getState().disableSync();
    useSettingsStore.getState().resetToDefaults();
    useSettingsStore.getState().enableSync(...A);
    useSettingsStore.getState().updateSetting('settingsSyncDisabled', true);
    await useSettingsStore.getState().flushSync();
    apiFetch.mockClear();
  });

  it("n'envoie rien, pas même un changement de thème", async () => {
    useThemeStore.getState().setTheme('dark');
    useSettingsStore.getState().updateSetting('fontSize', 'large');
    await useSettingsStore.getState().flushSync();
    expect(envois()).toHaveLength(0);
  });

  it('ne laisse pas revenir la copie du serveur', async () => {
    useSettingsStore.getState().updateSetting('fontSize', 'small');
    apiFetch.mockResolvedValueOnce(reponse({ settings: { fontSize: 'large', settingsSyncDisabled: true } }));
    await useSettingsStore.getState().loadFromServer(...A);
    expect(useSettingsStore.getState().fontSize).toBe('small');
  });

  it("se rallume si un autre appareil l'a rallumée", async () => {
    apiFetch.mockResolvedValueOnce(reponse({ settings: { fontSize: 'large', settingsSyncDisabled: false } }));
    await useSettingsStore.getState().loadFromServer(...A);
    expect(useSettingsStore.getState().settingsSyncDisabled).toBe(false);
    expect(useSettingsStore.getState().fontSize).toBe('large');
  });

  it("le changement de l'interrupteur, lui, part", async () => {
    useSettingsStore.getState().updateSetting('settingsSyncDisabled', false);
    await useSettingsStore.getState().flushSync();
    expect(envois()).toHaveLength(1);
  });
});

/** **Le refus se dit** (0.01.2, lot 4). */
describe('un enregistrement refusé', () => {
  const ecoute = vi.fn();
  beforeEach(() => {
    apiFetch.mockReset();
    localStorage.clear();
    useSettingsStore.getState().disableSync();
    useSettingsStore.getState().resetToDefaults();
    useSettingsStore.getState().enableSync(...A);
    ecoute.mockReset();
    window.addEventListener(REGLAGES_REFUSES, ecoute);
  });

  it('se dit, une fois', async () => {
    apiFetch.mockResolvedValue(reponse({ error: 'Identity mismatch' }, 403));
    useSettingsStore.getState().updateSetting('fontSize', 'large');
    await useSettingsStore.getState().flushSync();
    useSettingsStore.getState().enableSync(...A);
    expect(ecoute).toHaveBeenCalledTimes(1);
  });

  it("ne se dit pas en mode assistance, qui refuse à bon droit", async () => {
    apiFetch.mockResolvedValue(reponse({ error: 'lecture_seule' }, 403));
    useSettingsStore.getState().updateSetting('fontSize', 'large');
    await useSettingsStore.getState().flushSync();
    expect(ecoute).not.toHaveBeenCalled();
  });
});
