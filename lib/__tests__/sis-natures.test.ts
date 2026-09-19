import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';
import { estUneNature, MOT_DE_LA_NATURE, NATURES_DE_SEANCE } from '@/lib/sis/natures';

// La liste des natures vivait à quatre endroits — la base, deux routes, le
// formulaire. Le TD est entré dans trois d'entre eux, et la pose a continué
// de le refuser pendant que le formulaire le proposait : on pouvait convertir
// une règle en TD, jamais en créer un.
//
// Cette épreuve tient la liste et le `CHECK` de la migration côte à côte. Si
// une nature s'ajoute d'un seul côté, elle le dit.

describe('les natures de séance', () => {
  it('le code dit exactement ce que la base accepte', () => {
    const sql = readFileSync(
      join(process.cwd(), 'db/migrations/0015-le-td-est-une-nature.sql'),
      'utf8'
    );

    const contraintes = [...sql.matchAll(/CHECK \(type IN \(([^)]*)\)\)/g)].map((m) =>
      m[1].split(',').map((v) => v.trim().replace(/^'|'$/g, ''))
    );

    expect(contraintes.length).toBeGreaterThan(0);

    for (const acceptees of contraintes) {
      expect(acceptees).toEqual([...NATURES_DE_SEANCE]);
    }
  });

  it('chaque nature porte son mot français, pour ce qui se lit hors de l’application', () => {
    // Le titre d'un événement part dans l'agenda d'un téléphone, qui ne porte
    // aucune de nos traductions.
    expect(Object.keys(MOT_DE_LA_NATURE).sort()).toEqual([...NATURES_DE_SEANCE].sort());
  });

  it('le TD est une nature — celle que la pose refusait', () => {
    expect(estUneNature('td')).toBe(true);
  });

  it('une nature inventée se refuse', () => {
    expect(estUneNature('colle')).toBe(false);
  });
});
