import { describe, expect, it, vi } from 'vitest';

vi.mock('@/db/client', () => ({ baseSis: vi.fn() }));

import { gestesSurLArticle, lireLEcrit } from '@/lib/lms/articles';

const publie = { auteur: 'prof@mpstar.ma', publieLe: new Date('2026-10-13T08:00:00Z'), retireLe: null };
const brouillon = { ...publie, publieLe: null };
const qui = (adresse: string, tenir = false) => ({ adresse, tenir });

describe('les gestes sur un article (0.36)', () => {
  it('tout le monde lit et commente un article publié, n’y touche pas', () =>
    expect(gestesSurLArticle(qui('eleve@mpstar.ma'), publie)).toEqual({ lire: true, modifier: false, retirer: false, epingler: false, commenter: true, moderer: false }));
  it('l’auteur le modifie, le retire, modère son fil ; ne l’épingle pas', () =>
    expect(gestesSurLArticle(qui('prof@mpstar.ma'), publie)).toEqual({ lire: true, modifier: true, retirer: true, epingler: false, commenter: true, moderer: true }));
  it('le superStaff l’épingle et le retire, ne le modifie pas', () =>
    expect(gestesSurLArticle(qui('dir@mpstar.ma', true), publie)).toMatchObject({ modifier: false, retirer: true, epingler: true, moderer: false }));
  it('un brouillon ne se lit que de son auteur, ne se commente pas, ne s’épingle pas', () => {
    expect(gestesSurLArticle(qui('eleve@mpstar.ma'), brouillon).lire).toBe(false);
    expect(gestesSurLArticle(qui('dir@mpstar.ma', true), brouillon)).toMatchObject({ lire: false, retirer: false, epingler: false });
    expect(gestesSurLArticle(qui('prof@mpstar.ma'), brouillon)).toMatchObject({ lire: true, modifier: true, commenter: false });
  });
  it('un article retiré n’offre plus rien', () =>
    expect(Object.values(gestesSurLArticle(qui('prof@mpstar.ma', true), { ...publie, retireLe: new Date() })).some(Boolean)).toBe(false));
});

describe('ce que l’auteur écrit (0.36)', () => {
  it('le titre, le résumé, le texte sont exigés, dans cet ordre', () => {
    expect(lireLEcrit({ resume: 'r', texte: 't' })).toEqual({ manque: 'titre' });
    expect(lireLEcrit({ titre: 'T', resume: '  ', texte: 't' })).toEqual({ manque: 'resume' });
    expect(lireLEcrit({ titre: 'T', resume: 'r' })).toEqual({ manque: 'texte' });
  });
  it('le résumé : une ligne, trois cents caractères au plus ; publier se dit', () => {
    const e = lireLEcrit({ titre: ' T ', resume: `a\n\nb ${'x'.repeat(400)}`, texte: 't', publier: true });
    expect(e).toMatchObject({ titre: 'T', publier: true });
    expect('resume' in e && e.resume.startsWith('a b ') && e.resume.length).toBe(300);
    expect(lireLEcrit({ titre: 'T', resume: 'r', texte: 't', publier: 'oui' })).toMatchObject({ publier: false });
  });
  it("la rubrique : tutoriel s'il le dit, article sinon (0.63)", () => {
    expect(lireLEcrit({ titre: 'T', resume: 'r', texte: 't', rubrique: 'tutoriel' })).toMatchObject({ rubrique: 'tutoriel' });
    expect(lireLEcrit({ titre: 'T', resume: 'r', texte: 't', rubrique: 'autre' })).toMatchObject({ rubrique: 'article' });
    expect(lireLEcrit({ titre: 'T', resume: 'r', texte: 't' })).toMatchObject({ rubrique: 'article' });
  });
});
