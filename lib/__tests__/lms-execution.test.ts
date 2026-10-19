import { afterEach, describe, expect, it } from 'vitest';
import { Execution, type Sortie } from '@/lib/lms/execution';

const URL_EXEC = 'https://py.mpstar.ma/azcpge/executeur/';
const ORIGINE = 'https://py.mpstar.ma';

/** Un message de la page d'exécution, tel que le navigateur le livre. */
function depuisLeCadre(data: unknown, origin = ORIGINE, source?: Window | null) {
  const cadre = document.querySelector('iframe')!;
  window.dispatchEvent(new MessageEvent('message', { data, origin, source: source === undefined ? cadre.contentWindow : source }));
}
const attendre = () => new Promise((r) => setTimeout(r, 0));

/** **L'exécution des cellules** (0.70.1) : le côté socle de la page d'exécution. */
describe('Execution', () => {
  let e: Execution | null = null;
  afterEach(() => {
    e?.fermer();
    e = null;
  });

  it('un cadre au premier ▶, gardant son origine ; une cellule après la prête', async () => {
    e = new Execution(URL_EXEC);
    expect(document.querySelector('iframe')).toBeNull();
    const sorties: Sortie[] = [];
    const numeros: number[] = [];
    const fin = e.executer('1 + 1', { surSortie: (s) => sorties.push(s), surDebut: (n) => numeros.push(n) });
    const cadre = document.querySelector('iframe')!;
    expect(cadre.getAttribute('sandbox')).toBe('allow-scripts allow-same-origin');
    expect(cadre.src).toBe(URL_EXEC);
    depuisLeCadre({ type: 'prete' });
    await attendre();
    expect(numeros).toEqual([1]);
    depuisLeCadre({ type: 'sortie', id: 'c1', genre: 'texte', texte: '2' });
    depuisLeCadre({ type: 'fini', id: 'c1', ok: true });
    expect(await fin).toBe('ok');
    expect(sorties).toEqual([{ genre: 'texte', texte: '2' }]);
  });

  it("un message d'ailleurs, ou d'un genre inconnu, ne compte pas", async () => {
    e = new Execution(URL_EXEC);
    const sorties: Sortie[] = [];
    const fin = e.executer('x', { surSortie: (s) => sorties.push(s), surDebut: () => {} });
    depuisLeCadre({ type: 'prete' });
    await attendre();
    depuisLeCadre({ type: 'sortie', id: 'c1', genre: 'texte', texte: 'intrus' }, 'https://az.mpstar.ma');
    depuisLeCadre({ type: 'sortie', id: 'c1', genre: 'texte', texte: 'intrus' }, ORIGINE, window);
    depuisLeCadre({ type: 'sortie', id: 'c1', genre: 'html', texte: '<img onerror=x>' });
    depuisLeCadre({ type: 'fini', id: 'c1', ok: false });
    expect(await fin).toBe('erreur');
    expect(sorties).toEqual([]);
  });

  it('une cellule après l’autre ; interrompre les termine toutes, le compte repart', async () => {
    e = new Execution(URL_EXEC);
    const numeros: number[] = [];
    const a = e.executer('while True: pass', { surSortie: () => {}, surDebut: (n) => numeros.push(n) });
    const b = e.executer('print(2)', { surSortie: () => {}, surDebut: (n) => numeros.push(n) });
    depuisLeCadre({ type: 'prete' });
    await attendre();
    expect(numeros).toEqual([1]);
    expect(e.occupe).toBe(true);
    e.interrompre();
    expect(await a).toBe('interrompue');
    expect(await b).toBe('interrompue');
    const c = e.executer('print(3)', { surSortie: () => {}, surDebut: (n) => numeros.push(n) });
    await attendre();
    expect(numeros).toEqual([1, 1]);
    depuisLeCadre({ type: 'fini', id: 'c3', ok: true });
    expect(await c).toBe('ok');
  });

  it('une interaction se réexécute sans toucher au compte ; ses sorties portent sa zone', async () => {
    e = new Execution(URL_EXEC);
    const numeros: number[] = [];
    const premiere = e.executer('@interact…', { surSortie: () => {}, surDebut: (n) => numeros.push(n) });
    depuisLeCadre({ type: 'prete' });
    await attendre();
    depuisLeCadre({ type: 'fini', id: 'c1', ok: true });
    await premiere;
    const envoyes: unknown[] = [];
    const cadre = document.querySelector('iframe')!;
    const poster = cadre.contentWindow!.postMessage.bind(cadre.contentWindow);
    cadre.contentWindow!.postMessage = ((m: unknown, o: string) => (envoyes.push(m), poster(m, o))) as typeof poster;
    const sorties: Sortie[] = [];
    const r = e.interagir('ab12-1', { n: 3 }, (s) => sorties.push(s));
    await attendre();
    expect(envoyes).toEqual([{ type: 'interagir', interaction: 'ab12-1', valeurs: { n: 3 }, id: 'c2' }]);
    depuisLeCadre({ type: 'sortie', id: 'c2', genre: 'flux', texte: 'E = 6', zone: 'ab12-1' });
    depuisLeCadre({ type: 'fini', id: 'c2', ok: true });
    expect(await r).toBe('ok');
    expect(sorties).toEqual([{ genre: 'flux', texte: 'E = 6', zone: 'ab12-1' }]);
    expect(numeros).toEqual([1]);
  });
});
