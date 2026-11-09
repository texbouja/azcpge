import { describe, expect, it } from 'vitest';
import { appliquerLesChangements } from '@/lib/files/changements';

const d = (id: string, parentId: string | null) => ({ id, parentId, blobId: null });
const f = (id: string, parentId: string | null) => ({ id, parentId, blobId: `b-${id}` });

describe('une liste de nœuds tenue par ses changements', () => {
  const gardes = [d('r', null), d('a', 'r'), f('x', 'a'), f('y', 'a')];

  it('rien de visible n’a changé : la liste reste', () => {
    // Le professeur enregistre un fichier qu'on ne voit pas : changé, introuvable.
    expect(appliquerLesChangements(gardes, { created: ['p'], updated: ['q'], destroyed: [] }, [])).toEqual(gardes);
  });

  it('un fichier modifié, un fichier créé sous un dossier connu, un fichier détruit', () => {
    const lus = [{ ...f('x', 'a'), nom: 'neuf' }, f('z', 'a')];
    const r = appliquerLesChangements(gardes, { created: ['z'], updated: ['x'], destroyed: ['y'] }, lus);
    expect(r?.map((n) => n.id).sort()).toEqual(['a', 'r', 'x', 'z']);
    expect(r?.find((n) => n.id === 'x')).toMatchObject({ nom: 'neuf' });
  });

  it('un fichier qui n’est plus visible quitte la liste', () => {
    expect(appliquerLesChangements(gardes, { created: [], updated: ['y'], destroyed: [] }, [])?.map((n) => n.id)).toEqual(['r', 'a', 'x']);
  });

  it('un dossier touché : la liste se relit', () => {
    expect(appliquerLesChangements(gardes, { created: [], updated: ['a'], destroyed: [] }, [d('a', 'r')])).toBeNull();
    expect(appliquerLesChangements(gardes, { created: [], updated: [], destroyed: ['a'] }, [])).toBeNull();
    expect(appliquerLesChangements(gardes, { created: ['n'], updated: [], destroyed: [] }, [d('n', 'r')])).toBeNull();
  });

  it('un nœud sous un parent inconnu : la liste se relit', () => {
    expect(appliquerLesChangements(gardes, { created: ['z'], updated: [], destroyed: [] }, [f('z', 'ailleurs')])).toBeNull();
  });
});
