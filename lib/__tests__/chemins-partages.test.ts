import { describe, expect, it } from 'vitest';
import { cheminsDe, type NoeudDuChemin } from '@/lib/files/chemins-partages';

const n = (id: string, parentId: string | null, name = id): NoeudDuChemin => ({ id, name, parentId });

// professeurs/sadik/Maths/Cours/{p1,p2}, professeurs/sadik/Colles, professeurs/ali/Colles, entrees/direction
const TOUS = [
  n('profs', null, 'professeurs'),
  n('sadik', 'profs', 'boujaida_sadik'),
  n('maths', 'sadik', 'Maths'),
  n('cours', 'maths', 'Cours'),
  n('p1', 'cours'),
  n('p2', 'cours'),
  n('colles-s', 'sadik', 'Colles'),
  n('ali', 'profs', 'taibi_ali'),
  n('colles-a', 'ali', 'Colles'),
  n('entrees', null),
  n('porte', 'entrees', 'direction')
];

describe('cheminsDe', () => {
  it('rend chaque dossier du chemin une fois', () => {
    const lus = [n('p1', 'cours'), n('p2', 'cours'), n('colles-s', 'sadik'), n('colles-a', 'ali')];
    const { ancetres, masques } = cheminsDe(TOUS, lus, new Set());
    expect(ancetres.map((a) => a.id).sort()).toEqual(['ali', 'cours', 'maths', 'profs', 'sadik']);
    expect(ancetres.find((a) => a.id === 'sadik')).toEqual({ id: 'sadik', name: 'boujaida_sadik', parentId: 'profs' });
    expect(masques).toEqual([]);
  });

  it('s’arrête à un dossier que la personne lit déjà', () => {
    const { ancetres } = cheminsDe(TOUS, [n('p1', 'cours'), n('maths', 'sadik')], new Set());
    expect(ancetres.map((a) => a.id).sort()).toEqual(['cours', 'profs', 'sadik']);
  });

  it('tait les portes, sans leur chemin', () => {
    const { ancetres, masques } = cheminsDe(TOUS, [n('porte', 'entrees')], new Set(['porte']));
    expect(masques).toEqual(['porte']);
    expect(ancetres).toEqual([]);
  });

  it('ne tourne pas sur un cycle', () => {
    const boucle = [n('a', 'b'), n('b', 'a'), n('x', 'a')];
    expect(cheminsDe(boucle, [n('x', 'a')], new Set()).ancetres.map((a) => a.id).sort()).toEqual(['a', 'b']);
  });
});
