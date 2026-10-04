import { describe, expect, it } from 'vitest';
import { lireLaSaisie } from '@/lib/sis/taches-personnelles';

describe('lireLaSaisie', () => {
  it('garde ce que la personne a écrit', () => {
    expect(lireLaSaisie({ titre: '  Corriger les copies ', note: 'MP2', jour: '2026-10-06', heure: '18:00' })).toEqual({
      ok: true,
      saisie: { titre: 'Corriger les copies', note: 'MP2', jour: '2026-10-06', heure: '18:00' }
    });
  });

  it('un titre est exigé, et borné', () => {
    expect(lireLaSaisie({ titre: '  ' })).toEqual({ ok: false, champ: 'titre' });
    expect(lireLaSaisie({ titre: 'x'.repeat(201) })).toEqual({ ok: false, champ: 'titre' });
  });

  it('le jour et l’heure sont muraux ; l’heure ne va pas sans le jour', () => {
    expect(lireLaSaisie({ titre: 't', jour: '06/10/2026' })).toEqual({ ok: false, champ: 'jour' });
    expect(lireLaSaisie({ titre: 't', heure: '18:00' })).toEqual({ ok: false, champ: 'heure' });
    expect(lireLaSaisie({ titre: 't', jour: '2026-10-06', heure: '25:00' })).toEqual({ ok: false, champ: 'heure' });
    expect(lireLaSaisie({ titre: 't', jour: '2026-10-06', heure: '18:00:00' })).toMatchObject({ ok: true, saisie: { heure: '18:00' } });
  });

  it('une note vide n’est pas une note', () => {
    expect(lireLaSaisie({ titre: 't', note: '   ' })).toMatchObject({ ok: true, saisie: { note: null } });
  });
});
