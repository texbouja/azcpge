import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { diffuserSession, ecouterSession, idOnglet } from '@/lib/auth/session-channel';

// Le canal transporte, il ne décide pas. Ce fichier éprouve les deux
// promesses qui comptent : un onglet n'entend pas son propre message, et le
// repli porte le même message quand `BroadcastChannel` manque.

describe('canal de session', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('ignore le message de l’onglet qui l’a émis', () => {
    const recu = vi.fn();
    const arreter = ecouterSession(recu);

    diffuserSession({ type: 'logout', scope: 'all' });
    // L'émetteur a déjà démonté sa propre session : réagir le ferait deux
    // fois, et dans le cas de `removeAccount` il se déconnecterait d'un
    // compte qu'il venait seulement de retirer.
    expect(recu).not.toHaveBeenCalled();

    arreter();
  });

  it('porte le message par localStorage quand BroadcastChannel manque', () => {
    vi.stubGlobal('BroadcastChannel', undefined);

    const ecrites: Array<[string, string]> = [];
    const vraiSet = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, k: string, v: string) {
      ecrites.push([k, v]);
      vraiSet.call(this, k, v);
    });

    diffuserSession({ type: 'logout', scope: 'account', accountId: 'compte-1' });

    const signal = ecrites.find(([k]) => k === 'bulwark.session.signal');
    expect(signal).toBeDefined();

    const message = JSON.parse(signal![1]);
    expect(message).toMatchObject({ type: 'logout', scope: 'account', accountId: 'compte-1', origine: idOnglet() });

    // La clé est effacée aussitôt : deux déconnexions de suite doivent toutes
    // deux déclencher un événement `storage`, or une valeur identique n'en
    // déclenche pas.
    expect(localStorage.getItem('bulwark.session.signal')).toBeNull();
  });

  it('réagit à un message venu d’un autre onglet, par le repli', () => {
    vi.stubGlobal('BroadcastChannel', undefined);

    const recu = vi.fn();
    const arreter = ecouterSession(recu);

    window.dispatchEvent(new StorageEvent('storage', {
      key: 'bulwark.session.signal',
      newValue: JSON.stringify({ type: 'logout', scope: 'all', origine: 'un-autre-onglet' }),
    }));

    expect(recu).toHaveBeenCalledWith(expect.objectContaining({ type: 'logout', scope: 'all', origine: 'un-autre-onglet' }));

    arreter();
  });

  it('porte aussi le changement de compte (*Voir comme*, 0.15.1)', () => {
    vi.stubGlobal('BroadcastChannel', undefined);
    const recu = vi.fn();
    const arreter = ecouterSession(recu);
    window.dispatchEvent(new StorageEvent('storage', {
      key: 'bulwark.session.signal',
      newValue: JSON.stringify({ type: 'identite', scope: 'all', origine: 'un-autre-onglet' }),
    }));
    expect(recu).toHaveBeenCalledWith(expect.objectContaining({ type: 'identite' }));
    arreter();
  });

  it('ignore un type inconnu', () => {
    vi.stubGlobal('BroadcastChannel', undefined);
    const recu = vi.fn();
    const arreter = ecouterSession(recu);
    window.dispatchEvent(new StorageEvent('storage', {
      key: 'bulwark.session.signal',
      newValue: JSON.stringify({ type: 'autre', scope: 'all', origine: 'un-autre-onglet' }),
    }));
    expect(recu).not.toHaveBeenCalled();
    arreter();
  });
});
