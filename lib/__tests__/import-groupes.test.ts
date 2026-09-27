import { describe, expect, it } from 'vitest';
import { verifierGroupes, type ContexteGroupes } from '@/lib/import/groupes';

const CTX: ContexteGroupes = {
  annee: '2026-2027',
  eleves: [
    { personneId: 'a', code: 'INS-1', nom: 'ALAMI', prenom: 'Sara', classeId: 'mp1', classe: 'MP1' },
    { personneId: 'b', code: 'INS-2', nom: 'BENNANI', prenom: 'Omar', classeId: 'mp1', classe: 'MP1' },
    { personneId: 'c', code: 'INS-3', nom: 'CHAKIR', prenom: 'Ali', classeId: 'mp2', classe: 'MP2' },
    { personneId: 'd', code: 'INS-4', nom: 'CHAKIR', prenom: 'Ali', classeId: 'mp2', classe: 'MP2' }
  ],
  classes: new Map([
    ['mp1', { id: 'mp1', nom: 'MP1' }],
    ['mp2', { id: 'mp2', nom: 'MP2' }]
  ]),
  groupeDe: new Map([['b', 'G2']])
};

const ligne = (valeurs: Record<string, string>, id = 'l') => ({ id, source: '', valeurs });

describe('importer des groupes', () => {
  it('retrouve l’élève par l’ID, conforme le groupe', () => {
    const [v] = verifierGroupes([ligne({ id: 'INS-1', classe: 'MP 1', groupe: 'g 3' })], CTX);
    expect(v).toMatchObject({ nature: 'maj', erreurs: {}, ecriture: { personneId: 'a', classeId: 'mp1', groupe: 'G3' } });
  });

  it('sinon par le nom et le prénom, sans casse ni accents', () => {
    const [v] = verifierGroupes([ligne({ nom: 'alami', prenom: 'sára', classe: 'MP1', groupe: 'G1' })], CTX);
    expect(v.ecriture?.personneId).toBe('a');
  });

  it('un groupe inchangé n’écrit rien', () => {
    const [v] = verifierGroupes([ligne({ id: 'INS-2', classe: 'MP1', groupe: 'G2' })], CTX);
    expect(v).toMatchObject({ nature: 'inchangee', changements: [] });
  });

  it('la classe doit être celle de l’inscription', () => {
    const [v] = verifierGroupes([ligne({ id: 'INS-1', classe: 'MP2', groupe: 'G1' })], CTX);
    expect(v.erreurs).toEqual({ classe: 'deja_inscrit_ailleurs' });
    expect(v.ecriture).toBeNull();
  });

  it('introuvable, homonymes, doublon, groupe manquant', () => {
    const v = verifierGroupes(
      [
        ligne({ id: 'INS-9', classe: 'MP1', groupe: 'G1' }, '1'),
        ligne({ nom: 'CHAKIR', prenom: 'Ali', classe: 'MP2', groupe: 'G1' }, '2'),
        ligne({ id: 'INS-1', classe: 'MP1', groupe: 'G1' }, '3'),
        ligne({ id: 'INS-1', classe: 'MP1', groupe: 'G2' }, '4'),
        ligne({ id: 'INS-2', classe: 'MP1', groupe: '' }, '5')
      ],
      CTX
    );
    expect(v.map((x) => x.erreurs)).toEqual([
      { nom: 'eleve_introuvable' },
      { nom: 'homonymes' },
      {},
      { nom: 'doublon_dans_le_fichier' },
      { groupe: 'manquant' }
    ]);
  });

  it('une classe inconnue se refuse', () => {
    expect(verifierGroupes([ligne({ id: 'INS-1', classe: 'PSI', groupe: 'G1' })], CTX)[0].erreurs).toEqual({ classe: 'classe_inconnue' });
  });
});
