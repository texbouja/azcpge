import { describe, expect, it } from 'vitest';
import { cellule, extraire, lireCsv, normaliserEntete, trouverEntete } from '@/lib/import/lecture';
import { IMPORT_CANDIDATS, IMPORT_RENTREE } from '@/lib/import/declarations';
import { verifierPersonnes, type ContextePersonnes } from '@/lib/import/personnes';
import { normaliserClasse } from '@/lib/sis/import-csv';

const ctx: ContextePersonnes = {
  domaine: 'mpstar.ma',
  classes: new Map([
    ['mpsi1', { id: 'c-mpsi1', annee: '2026-2027', anneeDeCycle: 1 }],
    ['mps', { id: 'c-mps', annee: '2026-2027', anneeDeCycle: 2 }]
  ]),
  adressesPrises: new Set(['deja.pris@mpstar.ma'])
};

const lire = (texte: string, declaration = IMPORT_RENTREE) => {
  const lignes = lireCsv(texte);
  const entete = trouverEntete(lignes, declaration.champs);
  if (!entete.ok) throw new Error(`manque ${entete.manquants.join(',')}`);
  return extraire(lignes, entete, declaration.champs, '');
};

describe('import — la lecture', () => {
  it('saute le BOM d’Excel et reconnaît les colonnes par leur nom, dans n’importe quel ordre', () => {
    const l = lire('﻿CLASSE,Prénom,NOM,Autre\nMPSI1,ali,EL AMRANI,x\n');
    expect(l).toHaveLength(1);
    expect(l[0].valeurs).toEqual({ nom: 'EL AMRANI', prenom: 'ali', classe: 'MPSI1', mail: '' });
  });

  it('devine le point-virgule d’un Excel français, et respecte les guillemets', () => {
    expect(lireCsv('NOM;PRENOM\n"DUPONT; fils";Jean')[1]).toEqual(['DUPONT; fils', 'Jean']);
    expect(lireCsv('a,"b ""c""",d')[0]).toEqual(['a', 'b "c"', 'd']);
  });

  it('cherche l’en-tête sous un titre, et accepte les autres noms d’un champ', () => {
    const lignes = [['CLASSES PRÉPARATOIRES'], [], ['CODE', 'NOM', 'PRENOM', 'CLASSE', 'Emails'], ['x', 'B', 'W', 'MPSI1', 'w@b.ma']];
    const entete = trouverEntete(lignes, IMPORT_RENTREE.champs);
    expect(entete).toMatchObject({ ok: true, ligne: 2 });
    if (entete.ok) expect(extraire(lignes, entete, IMPORT_RENTREE.champs, 'Eleves')[0]).toMatchObject({ source: 'Eleves · ligne 4', valeurs: { mail: 'w@b.ma' } });
  });

  it('s’arrête sur un en-tête obligatoire manquant, et dit lequel', () => {
    expect(trouverEntete(lireCsv('NOM,CLASSE\nA,MPSI1'), IMPORT_RENTREE.champs)).toEqual({ ok: false, manquants: ['PRÉNOM'] });
  });

  it('ramène une date au jour qu’elle nomme, sans fuseau', () => {
    expect(cellule(new Date('2025-09-15T00:00:00.000Z'))).toBe('2025-09-15');
    expect(cellule(12)).toBe('12');
    expect(cellule(null)).toBe('');
  });

  it('compare les en-têtes sans casse, sans accent, sans espaces de trop', () => {
    expect(normaliserEntete('  Prénom ')).toBe(normaliserEntete('PRENOM'));
  });
});

describe('import — la vérification des personnes', () => {
  it('conforme la casse, forme l’adresse du centre, garde le mail comme canal', () => {
    const [v] = verifierPersonnes(lire('NOM,PRÉNOM,MAIL\nel amrani,ALI,ali@gmail.com'), ctx, false);
    expect(v.erreurs).toEqual({});
    expect(v.propre).toMatchObject({ nom: 'EL AMRANI', prenom: 'Ali', mail: 'ali@gmail.com' });
    expect(v.propre.email).toMatch(/@mpstar\.ma$/);
  });

  it('rattache chaque erreur à son champ, et rend toutes les lignes', () => {
    const v = verifierPersonnes(
      lire('NOM,PRÉNOM,CLASSE,MAIL\n,Ali,,\nPRIS,Deja,,\nX,Y,MPSI9,\nX,Y,,pas-un-mail\nADMIN,,,'),
      { ...ctx, adressesPrises: new Set([`deja.pris@mpstar.ma`]) },
      false
    );
    expect(v).toHaveLength(5);
    expect(v[0].erreurs).toEqual({ nom: 'manquant' });
    expect(v[2].erreurs).toEqual({ classe: 'classe_inconnue' });
    expect(v[3].erreurs).toMatchObject({ nom: 'doublon_dans_le_fichier', mail: 'mail_invalide' });
    expect(v[4].erreurs).toMatchObject({ prenom: 'manquant' });
  });

  it('n’inscrit jamais un compte de service', () => {
    // `sisadmin`, `diffuseur`… : un fichier ne doit pas pouvoir les recréer.
    const [v] = verifierPersonnes(lire('NOM,PRÉNOM\nsisadmin,'), ctx, false);
    expect(Object.keys(v.erreurs).length).toBeGreaterThan(0);
  });

  it('refuse un rang qui n’est pas un nombre, pour les candidats seulement', () => {
    const lignes = lire('NOM,PRÉNOM,RANG\nA,B,12\nC,D,douze', IMPORT_CANDIDATS);
    const v = verifierPersonnes(lignes, ctx, true);
    expect(v[0].erreurs).toEqual({});
    expect(v[1].erreurs).toEqual({ rang: 'rang_invalide' });
  });
});

describe('correspondance des classes', () => {
  it('fait de MP* le groupe mps', () => {
    expect(normaliserClasse('MP*')).toBe('mps');
    expect(ctx.classes.has(normaliserClasse(' MPSI 1 '))).toBe(true);
  });
});
