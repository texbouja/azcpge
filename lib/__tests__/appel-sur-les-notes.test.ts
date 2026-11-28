import { describe, expect, it } from 'vitest';
import { reporterLAppelSurLesNotes } from '@/lib/sis/devoir-en-base';

/**
 * **L'appel d'un DS descend dans les notes** (règle 33) ; une note posée ne cède
 * qu'à la confirmation, et jamais sur une épreuve rendue (28 nov. 2026).
 */
function base(renduLe: Date | null) {
  const ecrits: Array<{ quoi: string; valeurs?: unknown }> = [];
  const reponses: unknown[][] = [
    [{ periodeId: 'p', classeId: 'k', annee: '2026-2027' }], // la séance
    [{ id: 'd', periodeId: 'p', renduLe }], // le devoir
    [{ personneId: 'a', valeur: '0.00' }], // les notes posées
    [{ personneId: 'a' }, { personneId: 'b' }], // les élèves de la classe
  ];
  const lecture = () => {
    const c: Record<string, unknown> = {};
    for (const m of ['from', 'where']) c[m] = () => c;
    c.limit = async () => reponses.shift() ?? [];
    c.then = (ok: (v: unknown[]) => void) => ok(reponses.shift() ?? []);
    return c;
  };
  const tx = {
    select: lecture,
    update: () => ({ set: (v: unknown) => ({ where: async () => void ecrits.push({ quoi: 'update', valeurs: v }) }) }),
    insert: () => ({ values: async (v: unknown) => void ecrits.push({ quoi: 'insert', valeurs: v }) }),
    delete: () => ({ where: async () => void ecrits.push({ quoi: 'delete' }) }),
  };
  return { tx: tx as never, ecrits };
}

describe('reporterLAppelSurLesNotes', () => {
  it('sans confirmation, la note d’un absent reste : elle est rendue comme contredite', async () => {
    const { tx, ecrits } = base(null);
    expect(await reporterLAppelSurLesNotes(tx, { seanceId: 's', absents: ['a'] })).toEqual(['a']);
    expect(ecrits).toEqual([]);
  });
  it('confirmée, la note s’efface et la copie devient absente', async () => {
    const { tx, ecrits } = base(null);
    expect(await reporterLAppelSurLesNotes(tx, { seanceId: 's', absents: ['a'], ecraser: true })).toEqual([]);
    expect(ecrits).toEqual([{ quoi: 'update', valeurs: { absent: true, valeur: null } }]);
  });
  it('sur une épreuve rendue, même confirmée, la note reste', async () => {
    const { tx, ecrits } = base(new Date());
    expect(await reporterLAppelSurLesNotes(tx, { seanceId: 's', absents: ['a'], ecraser: true })).toEqual(['a']);
    expect(ecrits).toEqual([]);
  });
});
