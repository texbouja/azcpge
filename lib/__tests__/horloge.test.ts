import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { derniereOccurrence, estEchue } from '@/lib/horloge/echeance';
import { battre } from '@/lib/horloge/battre';
import type { ContexteDeTache } from '@/lib/taches/contexte';

describe('estEchue', () => {
  it('la dernière occurrence : aujourd’hui si l’heure est passée, sinon hier', () => {
    expect(derniereOccurrence('03:30', '2026-10-07 03:30')).toBe('2026-10-07 03:30');
    expect(derniereOccurrence('03:30', '2026-10-07 03:29')).toBe('2026-10-06 03:30');
  });

  it('échue une fois par occurrence, rattrapée une seule fois après une panne', () => {
    expect(estEchue('03:30', null, '2026-10-07 10:00')).toBe(true);
    expect(estEchue('03:30', '2026-10-07 03:35', '2026-10-07 10:00')).toBe(false);
    expect(estEchue('03:30', '2026-10-06 03:35', '2026-10-07 03:29')).toBe(false);
    expect(estEchue('03:30', '2026-10-06 03:35', '2026-10-07 03:30')).toBe(true);
    expect(estEchue('03:30', '2026-10-03 03:35', '2026-10-07 12:00')).toBe(true);
  });
});

// Une base de poche : le fuseau, le verrou, les passages.
function base(passages: Array<{ tache: string; passe_le: Date }>, verrou = true) {
  const ecrits: unknown[][] = [];
  const sql = vi.fn(async (morceaux: TemplateStringsArray, ...valeurs: unknown[]) => {
    const texte = morceaux.join('?');
    if (texte.includes('parametres')) return [{ valeur: 'UTC' }];
    if (texte.includes('pg_try_advisory_lock')) return [{ pris: verrou }];
    if (texte.includes('SELECT tache, passe_le')) return passages;
    if (texte.includes('INSERT INTO horloge_passages')) ecrits.push(valeurs);
    return [];
  });
  return { sql, ecrits };
}
const contexte = (sql: unknown, pourDeVrai = true): ContexteDeTache =>
  ({ sql, creds: {}, pourDeVrai, journal: () => undefined }) as unknown as ContexteDeTache;

describe('battre', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-07T04:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('fait passer ce qui est échu, et garde son passage', async () => {
    const { sql, ecrits } = base([{ tache: 'roles', passe_le: new Date('2026-10-07T03:31:00Z') }]);
    const roles = vi.fn(async () => 1);
    const plafonds = vi.fn(async () => 2);
    const n = await battre(contexte(sql), [
      { nom: 'roles', chaqueJour: '03:30', executer: roles },
      { nom: 'plafonds', chaqueJour: '03:45', executer: plafonds }
    ]);
    expect(roles).not.toHaveBeenCalled();
    expect(plafonds).toHaveBeenCalledOnce();
    expect(n).toBe(2);
    expect(ecrits).toEqual([['plafonds', new Date('2026-10-07T04:00:00Z'), 'ok', null]]);
  });

  it('un échec ne retient pas les autres, se garde, et finit le battement en erreur', async () => {
    const { sql, ecrits } = base([]);
    const suivante = vi.fn(async () => 0);
    await expect(
      battre(contexte(sql), [
        { nom: 'a', chaqueJour: '03:30', executer: async () => Promise.reject(new Error('Stalwart muet')) },
        { nom: 'b', chaqueJour: '03:30', executer: suivante }
      ])
    ).rejects.toThrow('en échec : a');
    expect(suivante).toHaveBeenCalledOnce();
    expect(ecrits.map((e) => [e[0], e[2], e[3]])).toEqual([['a', 'echec', 'Stalwart muet'], ['b', 'ok', null]]);
  });

  it('à blanc, rien ne s’écrit ; verrou pris, rien ne passe', async () => {
    const a = base([]);
    await battre(contexte(a.sql, false), [{ nom: 'a', chaqueJour: '03:30', executer: async () => 0 }]);
    expect(a.ecrits).toEqual([]);
    const b = base([], false);
    const t = vi.fn(async () => 0);
    expect(await battre(contexte(b.sql), [{ nom: 'a', chaqueJour: '03:30', executer: t }])).toBe(0);
    expect(t).not.toHaveBeenCalled();
  });
});
