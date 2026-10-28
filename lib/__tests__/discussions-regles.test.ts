import { describe, expect, it } from 'vitest';
import { aliasDuSalon, ecartDuSalon, salonsVoulus } from '@/lib/discussions/regles';

const insc = (adresse: string, annee = '2026-2027') => ({ adresse, annee, niveau: 'MPSI', classe: 'MPSI1', adresseGroupe: 'mpsi1' });
const aff = (adresse: string, annee = '2026-2027') => ({ adresse, annee, niveau: 'MPSI', classe: 'MPSI1', adresseGroupe: 'mpsi1', matiereNomCourt: 'Maths', matiere: 'Mathématiques' });

describe('salonsVoulus', () => {
  it('reconduit promotion, niveau, matière-niveau, profs et direction', () => {
    const s = salonsVoulus([insc('a.b@mpstar.ma')], [aff('p.q@mpstar.ma')], ['d.e@mpstar.ma'], '2026-2027');
    expect([...s.keys()].sort()).toEqual(['direction', 'maths-mpsi', 'mpsi1-2026', 'mpsi2026', 'profs']);
    expect([...s.get('mpsi1-2026')!.membres].sort()).toEqual(['a.b', 'p.q']);
    expect([...s.get('mpsi2026')!.membres]).toEqual(['a.b']);
    expect(s.get('mpsi1-2026')!.nom).toBe('MPSI1 2026');
    expect(s.get('maths-mpsi')!.nom).toBe('Mathématiques MPSI');
  });

  it("garde les promotions passées ; l'enseignement d'une autre année ne tient que la promotion", () => {
    const s = salonsVoulus([insc('a.b@mpstar.ma', '2025-2026'), insc('a.b@mpstar.ma')], [aff('p.q@mpstar.ma', '2025-2026')], [], '2026-2027');
    expect(s.has('mpsi1-2025')).toBe(true);
    expect([...s.get('mpsi1-2025')!.membres].sort()).toEqual(['a.b', 'p.q']);
    expect(s.has('profs')).toBe(false);
    expect(s.has('maths-mpsi')).toBe(false);
  });
});

describe('ecartDuSalon', () => {
  it('fait entrer et sortir, jamais le compte du centre', () => {
    expect(ecartDuSalon(new Set(['a', 'b']), new Set(['b', 'c', 'sisadmin']), 'sisadmin')).toEqual({ entrer: ['a'], sortir: ['c'] });
  });
});

it('aliasDuSalon', () => expect(aliasDuSalon('mpsi1-2026', 'mpstar.ma')).toBe('#mpsi1-2026:mpstar.ma'));
