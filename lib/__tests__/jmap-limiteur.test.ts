import { describe, expect, it } from 'vitest';
import { Limiteur } from '@/lib/jmap/limiteur';

const attendre = () => new Promise((r) => setTimeout(r, 0));

describe('le limiteur de requêtes simultanées (incident du 13 oct.)', () => {
  it('jamais plus que le plafond en vol ; les autres partent dans l’ordre', async () => {
    const l = new Limiteur(() => 4);
    let max = 0;
    const ordre: number[] = [];
    const reponses: Array<() => void> = [];
    const toutes = Array.from({ length: 12 }, (_, i) =>
      l.run(async () => {
        ordre.push(i);
        max = Math.max(max, l.charge.enVol);
        await new Promise<void>((r) => reponses.push(r));
        return i;
      })
    );
    await attendre();
    expect(l.charge).toEqual({ enVol: 4, enAttente: 8 });
    while (reponses.length) {
      reponses.shift()!();
      await attendre();
      await attendre();
    }
    expect(await Promise.all(toutes)).toEqual([...Array(12).keys()]);
    expect(max).toBe(4);
    expect(ordre).toEqual([...Array(12).keys()]);
  });

  it('une requête qui échoue rend sa place', async () => {
    const l = new Limiteur(() => 1);
    await expect(l.run(() => Promise.reject(new Error('non')))).rejects.toThrow('non');
    await expect(l.run(async () => 'oui')).resolves.toBe('oui');
    expect(l.charge).toEqual({ enVol: 0, enAttente: 0 });
  });

  it('un plafond absurde vaut un', async () => {
    const l = new Limiteur(() => 0);
    await expect(l.run(async () => 1)).resolves.toBe(1);
  });
});
