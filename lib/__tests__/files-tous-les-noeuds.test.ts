import { describe, expect, it } from 'vitest';
import { lireTousLesNoeuds, type Appel, type Appeler, type Reponse } from '@/lib/files/tous-les-noeuds';

/**
 * Au-delà de la borne de Stalwart (0.41, lot 5, d'après l'amont #1069) — un
 * faux serveur qui répond comme Stalwart : `ids: null` s'arrête à
 * `maxObjectsInGet` sans le dire, une liste d'identifiants trop longue est
 * refusée, `FileNode/query` borne `limit`.
 */
interface Faux {
  id: string;
  parentId: string | null;
  name: string;
  blobId: string | null;
}
const fichier = (id: string, parentId: string | null = null): Faux => ({ id, parentId, name: `${id}.md`, blobId: `b-${id}` });
const dossier = (id: string, parentId: string | null = null): Faux => ({ id, parentId, name: id, blobId: null });

function fauxServeur(noeuds: Faux[], o: { max: number; requeteMax?: number; requeteSansDossiers?: boolean; requeteEchoue?: boolean }) {
  const envoyes: Appel[][] = [];
  const appeler: Appeler = async (appels) => {
    envoyes.push(appels);
    return appels.map(([methode, args, id]): Reponse => {
      if (methode === 'FileNode/get') {
        const ids = args.ids as string[] | null;
        if (ids === null) return [methode, { list: noeuds.slice(0, o.max) }, id];
        if (ids.length > o.max) return ['error', { type: 'requestTooLarge' }, id];
        return [methode, { list: noeuds.filter((n) => ids.includes(n.id)), notFound: ids.filter((x) => !noeuds.some((n) => n.id === x)) }, id];
      }
      if (methode === 'FileNode/query') {
        if (o.requeteEchoue) return ['error', { type: 'unknownMethod' }, id];
        const visibles = o.requeteSansDossiers ? noeuds.filter((n) => n.blobId !== null) : noeuds;
        const position = (args.position as number) ?? 0;
        const limite = Math.min((args.limit as number) ?? Infinity, o.requeteMax ?? Infinity);
        return [methode, { ids: visibles.slice(position, position + limite).map((n) => n.id), position, total: visibles.length }, id];
      }
      return ['error', { type: 'unknownMethod' }, id];
    });
  };
  return { appeler, envoyes };
}
const ids = (l: { id: string }[]) => l.map((n) => n.id).sort();

describe('lireTousLesNoeuds', () => {
  it('une seule requête tant que le compte tient dans une lecture', async () => {
    const { appeler, envoyes } = fauxServeur([dossier('d'), fichier('a', 'd'), fichier('b')], { max: 5 });
    const r = await lireTousLesNoeuds(appeler, 'c', ['name'], { maxObjectsInGet: 5, maxCallsInRequest: 16 });
    expect(ids(r.noeuds)).toEqual(['a', 'b', 'd']);
    expect(r.incomplete).toBeNull();
    expect(envoyes).toHaveLength(1);
  });

  it('au-delà de la borne : la requête paginée, puis les manquants par lots', async () => {
    const tous = [dossier('d'), ...Array.from({ length: 23 }, (_, i) => fichier(`f${i}`, 'd'))];
    const { appeler, envoyes } = fauxServeur(tous, { max: 5, requeteMax: 7 });
    const r = await lireTousLesNoeuds(appeler, 'c', ['name'], { maxObjectsInGet: 5, maxCallsInRequest: 2 });
    expect(ids(r.noeuds)).toEqual(ids(tous));
    expect(r.incomplete).toBeNull();
    // Aucune lecture ne dépasse la borne : le serveur aurait refusé.
    for (const appels of envoyes) for (const [m, a] of appels) if (m === 'FileNode/get' && a.ids) expect((a.ids as string[]).length).toBeLessThanOrEqual(5);
    // Et pas plus de deux appels par requête.
    for (const appels of envoyes) expect(appels.length).toBeLessThanOrEqual(2);
  });

  it('les dossiers que la requête omet se lisent par leur identifiant', async () => {
    const tous = [dossier('racine'), dossier('sous', 'racine'), ...Array.from({ length: 8 }, (_, i) => fichier(`f${i}`, 'sous'))];
    const { appeler } = fauxServeur([...tous.slice(2), ...tous.slice(0, 2)], { max: 5, requeteSansDossiers: true });
    const r = await lireTousLesNoeuds(appeler, 'c', ['name', 'parentId'], { maxObjectsInGet: 5, maxCallsInRequest: 16 });
    expect(ids(r.noeuds)).toEqual(ids(tous));
  });

  it('une requête qui échoue : ce qui est lu reste, et l’incomplétude se dit', async () => {
    const tous = Array.from({ length: 9 }, (_, i) => fichier(`f${i}`));
    const { appeler } = fauxServeur(tous, { max: 5, requeteEchoue: true });
    const r = await lireTousLesNoeuds(appeler, 'c', ['name'], { maxObjectsInGet: 5, maxCallsInRequest: 16 });
    expect(r.noeuds).toHaveLength(5);
    expect(r.incomplete?.noeuds).toBe(5);
  });

  it('un parent illisible (un partage sans ses parents) ne fait pas boucler', async () => {
    const tous = Array.from({ length: 6 }, (_, i) => fichier(`f${i}`, 'cache'));
    const { appeler } = fauxServeur(tous, { max: 5 });
    const r = await lireTousLesNoeuds(appeler, 'c', ['name'], { maxObjectsInGet: 5, maxCallsInRequest: 16 });
    expect(r.noeuds).toHaveLength(6);
    expect(r.incomplete).toBeNull();
  });
});
