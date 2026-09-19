import { describe, it, expect } from 'vitest';
import { enColonnes } from '@/lib/sis/edt-colonnes';

// La mise en colonnes des séances simultanées. Une classe dédoublée en TP a
// deux séances à la même heure : empilées, leurs textes se superposent et
// aucune des deux ne se lit.
//
// Elle vit dans `lib/sis/edt-colonnes.ts` et non dans l'écran : une règle
// écrite à deux endroits finit par y être écrite de deux façons, et une
// épreuve qui éprouve une copie n'éprouve rien.

interface Creneau {
  id: string;
  debut: string;
  fin: string;
}

const c = (id: string, d: string, f: string): Creneau => ({
  id,
  debut: `2026-09-16 ${d}:00`,
  fin: `2026-09-16 ${f}:00`
});

describe('les séances simultanées se partagent la largeur', () => {
  it('deux TP à la même heure font deux colonnes', () => {
    const r = enColonnes([c('g1', '14:00', '16:00'), c('g2', '14:00', '16:00')]);

    expect(r.map((x) => x.colonnes)).toEqual([2, 2]);
    expect(new Set(r.map((x) => x.colonne))).toEqual(new Set([0, 1]));
  });

  it('des séances qui ne se touchent pas restent pleine largeur', () => {
    const r = enColonnes([c('matin', '08:00', '10:00'), c('apres', '14:00', '16:00')]);

    expect(r.every((x) => x.colonnes === 1)).toBe(true);
  });

  it('une séance qui commence quand l’autre finit ne chevauche pas', () => {
    // 10:00–12:00 puis 12:00–14:00 : le calendrier les met côte à côte si on
    // compte mal, et la grille paraît alors deux fois plus étroite.
    const r = enColonnes([c('a', '10:00', '12:00'), c('b', '12:00', '14:00')]);

    expect(r.every((x) => x.colonnes === 1)).toBe(true);
  });

  it('une séance longue réutilise sa colonne quand elle est libre', () => {
    // Un cours de 4 h et deux TP d'affilée : trois séances, deux colonnes.
    const r = enColonnes([c('cours', '08:00', '12:00'), c('tp1', '08:00', '10:00'), c('tp2', '10:00', '12:00')]);

    expect(r.every((x) => x.colonnes === 2)).toBe(true);
    const parId = Object.fromEntries(r.map((x) => [(x.seance as Creneau).id, x.colonne]));
    expect(parId.tp1).toBe(parId.tp2);
  });

  it('rien à placer ne place rien', () => {
    expect(enColonnes([])).toEqual([]);
  });
});
