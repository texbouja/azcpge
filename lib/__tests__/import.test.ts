import { describe, expect, it } from 'vitest';
import { cellule, extraire, lireCsv, normaliserEntete, trouverEntete } from '@/lib/import/lecture';
import { IMPORT_CANDIDATS, IMPORT_ELEVES } from '@/lib/import/declarations';
import { adresseLibre, verifierPersonnes, type ContextePersonnes, type PersonneConnue } from '@/lib/import/personnes';
import { normaliserClasse } from '@/lib/sis/import-csv';

const connue = (email: string, nom: string, prenom: string, reste: Partial<PersonneConnue> = {}): PersonneConnue => ({
  id: `p-${email}`,
  email,
  nom,
  prenom,
  mail: '',
  statut: 'eleve',
  code: '',
  rang: '',
  classe: null,
  groupeColle: '',
  ...reste
});

const pris = connue('pris.deja@mpstar.ma', 'PRIS', 'Deja');
const ali = connue('elamrani.ali@mpstar.ma', 'EL AMRANI', 'Ali', { code: 'INS-1', mail: 'ali@gmail.com', classe: { id: 'c-mpsi1', nom: 'MPSI1' } });
const candidat = connue('bennani.sara@mpstar.ma', 'BENNANI', 'Sara', { statut: 'candidat', rang: '40' });

const ctx: ContextePersonnes = {
  domaine: 'mpstar.ma',
  anneeCourante: '2026-2027',
  classes: new Map([
    ['mpsi1', { id: 'c-mpsi1', nom: 'MPSI1', annee: '2026-2027', anneeDeCycle: 1 }],
    ['mps', { id: 'c-mps', nom: 'MP*', annee: '2026-2027', anneeDeCycle: 2 }]
  ]),
  parEmail: new Map([pris, ali, candidat].map((p) => [p.email, p])),
  parCode: new Map([[ali.code, ali]])
};

const lire = (texte: string, declaration = IMPORT_ELEVES) => {
  const lignes = lireCsv(texte);
  const entete = trouverEntete(lignes, declaration.champs);
  if (!entete.ok) throw new Error(`manque ${entete.manquants.join(',')}`);
  return extraire(lignes, entete, declaration.champs, '');
};

describe('import — la lecture', () => {
  it('saute le BOM d’Excel et reconnaît les colonnes par leur nom, dans n’importe quel ordre', () => {
    const l = lire('﻿CLASSE,Prénom,NOM,Autre\nMPSI1,ali,EL AMRANI,x\n');
    expect(l).toHaveLength(1);
    expect(l[0].valeurs).toMatchObject({ nom: 'EL AMRANI', prenom: 'ali', classe: 'MPSI1', mail: '', code: '' });
  });

  it('devine le point-virgule d’un Excel français, et respecte les guillemets', () => {
    expect(lireCsv('NOM;PRENOM\n"DUPONT; fils";Jean')[1]).toEqual(['DUPONT; fils', 'Jean']);
    expect(lireCsv('a,"b ""c""",d')[0]).toEqual(['a', 'b "c"', 'd']);
  });

  it('cherche l’en-tête sous un titre, et accepte les autres noms d’un champ', () => {
    const lignes = [['CLASSES PRÉPARATOIRES'], [], ['CODE', 'NOM', 'PRENOM', 'CLASSE', 'Emails'], ['x', 'B', 'W', 'MPSI1', 'w@b.ma']];
    const entete = trouverEntete(lignes, IMPORT_ELEVES.champs);
    expect(entete).toMatchObject({ ok: true, ligne: 2 });
    if (entete.ok) expect(extraire(lignes, entete, IMPORT_ELEVES.champs, 'Eleves')[0]).toMatchObject({ source: 'Eleves · ligne 4', valeurs: { mail: 'w@b.ma' } });
  });

  it('s’arrête sur un en-tête obligatoire manquant, et dit lequel', () => {
    expect(trouverEntete(lireCsv('NOM,CLASSE\nA,MPSI1'), IMPORT_ELEVES.champs)).toEqual({ ok: false, manquants: ['PRÉNOM'] });
    // La classe n'arrête plus le fichier des élèves (0.22) : une mise à jour
    // n'a pas à la répéter. Une personne nouvelle sans classe reste en erreur.
    expect(trouverEntete(lireCsv('NOM,PRENOM\nA,B'), IMPORT_ELEVES.champs).ok).toBe(true);
    expect(trouverEntete(lireCsv('NOM,PRENOM\nA,B'), IMPORT_CANDIDATS.champs).ok).toBe(true);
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
  it('crée une personne nouvelle : casse conformée, adresse du centre, mail comme canal', () => {
    const [v] = verifierPersonnes(lire('NOM,PRÉNOM,MAIL\nel idrissi,OMAR,omar@gmail.com', IMPORT_CANDIDATS), ctx, false);
    expect(v).toMatchObject({ nature: 'nouvelle', erreurs: {}, propre: { nom: 'EL IDRISSI', prenom: 'Omar', email: 'elidrissi.omar@mpstar.ma' } });
  });

  it('rattache chaque erreur à son champ, et rend toutes les lignes', () => {
    const v = verifierPersonnes(lire('NOM,PRÉNOM,CLASSE,MAIL\n,Ali,,\nX,Y,MPSI9,\nX,Y,,pas-un-mail\nADMIN,,,'), ctx, false);
    expect(v).toHaveLength(4);
    expect(v[0].erreurs).toEqual({ nom: 'manquant' });
    expect(v[1].erreurs).toEqual({ classe: 'classe_inconnue' });
    expect(v[2].erreurs).toMatchObject({ nom: 'doublon_dans_le_fichier', mail: 'mail_invalide' });
    expect(v[3].erreurs).toMatchObject({ prenom: 'manquant' });
  });

  it('chez les élèves, une personne nouvelle sans classe est en erreur ; une mise à jour, non', () => {
    const v = verifierPersonnes(lire('CODE,NOM,PRÉNOM,CLASSE\n,Nouveau,Venu,\nINS-1,El Amrani,Ali,'), ctx, false, true);
    expect(v[0].erreurs).toEqual({ classe: 'manquant' });
    expect(v[1].erreurs).toEqual({});
  });

  it('n’inscrit jamais un compte de service', () => {
    const [v] = verifierPersonnes(lire('NOM,PRÉNOM\nsisadmin,', IMPORT_CANDIDATS), ctx, false);
    expect(Object.keys(v.erreurs).length).toBeGreaterThan(0);
  });

  it('refuse un rang qui n’est pas un nombre, pour les candidats seulement', () => {
    const v = verifierPersonnes(lire('NOM,PRÉNOM,RANG\nA,B,12\nC,D,douze', IMPORT_CANDIDATS), ctx, true);
    expect(v[0].erreurs).toEqual({});
    expect(v[1].erreurs).toEqual({ rang: 'rang_invalide' });
  });
});

describe('import — la mise à jour', () => {
  it('complète une personne trouvée par son nom, en montrant l’écart, et signale l’ambiguïté', () => {
    const [v] = verifierPersonnes(lire('NOM,PRÉNOM,RANG,MAIL\nBennani,Sara,12,sara@gmail.com', IMPORT_CANDIDATS), ctx, true);
    expect(v.nature).toBe('maj');
    expect(v.ambigue).toBe(true);
    expect(v.changements).toEqual([
      { cle: 'mail', avant: '', apres: 'sara@gmail.com' },
      { cle: 'rang', avant: '40', apres: '12' }
    ]);
  });

  it('une cellule vide n’efface rien : la ligne est inchangée', () => {
    const [v] = verifierPersonnes(lire('NOM,PRÉNOM,CLASSE,MAIL\nEl Amrani,Ali,,'), ctx, false);
    expect(v).toMatchObject({ nature: 'inchangee', erreurs: {}, changements: [] });
  });

  it('inscrit dans la classe une personne qui n’en a pas cette année, et fait d’un candidat un élève', () => {
    const [v] = verifierPersonnes(lire('NOM,PRÉNOM,CLASSE\nBennani,Sara,MPSI1', IMPORT_CANDIDATS), ctx, true);
    expect(v.changements).toContainEqual({ cle: 'classe', avant: '', apres: 'MPSI1' });
  });

  it('ne change pas la classe par import', () => {
    const [v] = verifierPersonnes(lire('NOM,PRÉNOM,CLASSE\nEl Amrani,Ali,MP*'), ctx, false);
    expect(v.erreurs).toEqual({ classe: 'deja_inscrit_ailleurs' });
  });

  it('par le code, corrige un nom mal orthographié, sans toucher l’adresse', () => {
    const [v] = verifierPersonnes(lire('CODE,NOM,PRÉNOM\nINS-1,El Amrany,Ali', IMPORT_CANDIDATS), ctx, false);
    expect(v).toMatchObject({ nature: 'maj', ambigue: false, propre: { email: 'elamrani.ali@mpstar.ma' } });
    expect(v.changements).toEqual([{ cle: 'nom', avant: 'EL AMRANI', apres: 'EL AMRANY' }]);
  });

  it('un code différent derrière la même adresse est un homonyme : une personne nouvelle, adresse suffixée', () => {
    const [v] = verifierPersonnes(lire('CODE,NOM,PRÉNOM\nINS-2,El Amrani,Ali', IMPORT_CANDIDATS), ctx, false);
    expect(v).toMatchObject({ nature: 'nouvelle', propre: { email: 'elamrani.ali2@mpstar.ma', code: 'INS-2' } });
  });

  it('sans code, le geste « personne nouvelle » donne l’adresse suffixée', () => {
    const lignes = lire('NOM,PRÉNOM\nEl Amrani,Ali', IMPORT_CANDIDATS).map((l) => ({ ...l, nouvelle: true }));
    const [v] = verifierPersonnes(lignes, ctx, false);
    expect(v).toMatchObject({ nature: 'nouvelle', propre: { email: 'elamrani.ali2@mpstar.ma' } });
  });

  it('pose le code d’une personne qui n’en avait pas', () => {
    const [v] = verifierPersonnes(lire('CODE,NOM,PRÉNOM\nINS-9,Pris,Deja', IMPORT_CANDIDATS), ctx, false);
    expect(v.changements).toEqual([{ cle: 'code', avant: '', apres: 'INS-9' }]);
  });

  it('prend la première adresse libre', () => {
    const prises = new Set(['a.b@x.ma', 'a.b2@x.ma']);
    expect(adresseLibre('a.b@x.ma', (a) => prises.has(a))).toBe('a.b3@x.ma');
  });
});

describe('correspondance des classes', () => {
  it('pose le groupe de colle d’un élève inscrit, par son code, sans CLASSE', () => {
    // La forme du tableau de Sadik : ID, NOM, PRENOM, Groupe de Colle.
    const [v] = verifierPersonnes(lire('ID,NOM,PRENOM,Groupe de Colles\nINS-1,El Amrani,Ali, g 3 '), ctx, false, true);
    expect(v.erreurs).toEqual({});
    expect(v.nature).toBe('maj');
    expect(v.changements).toEqual([{ cle: 'groupe_colle', avant: '', apres: 'G3' }]);
  });

  it('un groupe de colle sans inscription n’a pas où se poser', () => {
    const [v] = verifierPersonnes(lire('NOM,PRÉNOM,GROUPE DE COLLE\nPris,Deja,G1'), ctx, false, true);
    expect(v.erreurs).toEqual({ groupe_colle: 'sans_inscription' });
  });

  it('un groupe de colle inchangé ne fait rien', () => {
    const inscrit: ContextePersonnes = { ...ctx, parCode: new Map([['INS-1', { ...ali, groupeColle: 'G3' }]]) };
    const [v] = verifierPersonnes(lire('ID,NOM,PRENOM,GROUPE DE COLLE\nINS-1,El Amrani,Ali,G3'), inscrit, false, true);
    expect(v.nature).toBe('inchangee');
  });

  it('fait de MP* le groupe mps', () => {
    expect(normaliserClasse('MP*')).toBe('mps');
    expect(ctx.classes.has(normaliserClasse(' MPSI 1 '))).toBe(true);
  });
});
