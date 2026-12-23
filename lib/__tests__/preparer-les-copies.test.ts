import { describe, expect, it } from 'vitest';
import { avisDuDevoir, lireLesAdresses, recoitDesCopies } from '@/lib/lms/preparer-les-copies';

describe('le DS ajouté (0.99, lot 8)', () => {
  it('reçoit des copies : un DS d’espace commun, au compte lms', () => {
    expect(recoitDesCopies({ espace: 'maths-mp', categorieId: 'ds', compte: null })).toBe(true);
    expect(recoitDesCopies({ espace: null, categorieId: 'ds', compte: null })).toBe(false);
    expect(recoitDesCopies({ espace: 'maths-mp', categorieId: 'cours', compte: null })).toBe(false);
    expect(recoitDesCopies({ espace: 'maths-mp', categorieId: 'ds', compte: 'x' })).toBe(false);
  });

  it('lit des adresses, en refuse une fausse', () => {
    expect(lireLesAdresses(' A@centre.ma, b@centre.ma\na@centre.ma ')).toEqual(['a@centre.ma', 'b@centre.ma']);
    expect(lireLesAdresses('')).toEqual([]);
    expect(lireLesAdresses('a@centre.ma, pas-une-adresse')).toBeNull();
    expect(lireLesAdresses(3)).toBeNull();
  });

  it('l’avis porte des données', () => {
    const a = avisDuDevoir({ id: 'p1', titre: 'DS 7', espace: 'maths-mp', auteur: 'A B' }, 'https://x/lms/espace/maths-mp/p/p1');
    expect(a.sujet).toBe('Nouveau DS — DS 7 · maths-mp');
    expect(a.corps.split('\n')).toEqual(['DS 7', 'Espace : maths-mp', 'Auteur : A B', 'Publication : p1', 'https://x/lms/espace/maths-mp/p/p1']);
  });
});

describe('trop d’envois en une heure (0.99, lot 8)', () => {
  it('un 429 de Stalwart se dit, en 429, avec son message', async () => {
    const { CopieRefusee } = await import('@/lib/lms/copies-corrigees');
    const { echec } = await import('@/lib/lms/reponses');
    const r = echec(new CopieRefusee('trop_d_envois'));
    expect(r.status).toBe(429);
    expect(await r.json()).toMatchObject({ error: 'trop_d_envois' });
    const fr = (await import('@/locales/fr/common.json')).default as unknown as Record<string, Record<string, string>>;
    const en = (await import('@/locales/en/common.json')).default as unknown as Record<string, Record<string, string>>;
    expect(fr.lms.copies_erreur_trop_d_envois).toBeTruthy();
    expect(en.lms.copies_erreur_trop_d_envois).toBeTruthy();
  });
});
