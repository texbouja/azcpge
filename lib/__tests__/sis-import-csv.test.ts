import { describe, it, expect } from 'vitest';
import { lireImport, normaliserClasse } from '@/lib/sis/import-csv';

// Le lecteur décide de ce qui entre en base. Ces épreuves portent sur ce
// qu'il **refuse** : c'est là que se joue la différence entre un import et un
// dégât.

const contexte = {
  domaine: 'mpstar.ma',
  classes: new Map([['mpsi1', { id: 'c1', annee: '2026-2027', anneeDeCycle: 1 }]]),
  adressesPrises: new Set(['deja.pris@mpstar.ma']),
};

describe('lecture du fichier de rentrée', () => {
  it('saute le BOM d’Excel et l’en-tête', () => {
    const lignes = lireImport('﻿\nNOM,PRÉNOM,,CLASSE,MAIL\nDupont,Jean,,MPSI1,jean@exemple.fr', contexte);

    expect(lignes).toHaveLength(1);
    expect(lignes[0]).toMatchObject({ nom: 'DUPONT', email: 'dupont.jean@mpstar.ma', motif: null });
  });

  it('conforme la casse à la lecture, pour que l’aperçu montre ce qui sera écrit', () => {
    // Un fichier vient d'un tableur : sa casse est celle que quelqu'un a
    // tapée. L'adresse, elle, ne bouge pas — elle ignore la casse.
    const [l] = lireImport('el amrani,mohamed taha,,MPSI1,', contexte);

    expect(l.nom).toBe('EL AMRANI');
    expect(l.prenom).toBe('Mohamed Taha');
    expect(l.email).toBe('elamrani.mohamedtaha@mpstar.ma');
  });

  it('forme l’adresse du centre, et garde le mail du fichier comme canal', () => {
    const [l] = lireImport('Lefèvre,Zoé,,MPSI1,zoe@exemple.fr', contexte);

    // Le MAIL du fichier est l'adresse **personnelle** : elle ne devient
    // jamais l'identité.
    expect(l.email).toBe('lefevre.zoe@mpstar.ma');
    expect(l.mailSecondaire).toBe('zoe@exemple.fr');
  });

  it('refuse un doublon dans le fichier sans fusionner', () => {
    const lignes = lireImport('Dupont,Jean,,MPSI1,\nDupont,Jean,,MPSI1,', contexte);

    expect(lignes[0].motif).toBeNull();
    expect(lignes[1].motif).toBe('doublon_dans_le_fichier');
  });

  it('refuse une adresse déjà inscrite', () => {
    // NOM puis PRÉNOM : « Deja,Pris » forme `deja.pris@…`, l'adresse déjà
    // présente dans le contexte.
    const [l] = lireImport('Deja,Pris,,MPSI1,', contexte);
    expect(l.motif).toBe('adresse_deja_prise');
  });

  it('refuse une classe que le centre n’ouvre pas', () => {
    const [l] = lireImport('Dupont,Jean,,TERMINALE,', contexte);
    expect(l.motif).toBe('classe_inconnue');
  });

  it('n’inscrit jamais un compte de service', () => {
    // `sisadmin`, `diffuseur`… : un fichier ne doit pas pouvoir les recréer
    // comme des élèves.
    const [l] = lireImport('sisadmin,,,,', contexte);
    expect(l.motif).not.toBeNull();
  });

  it('rend toutes les lignes, pas seulement jusqu’à la première erreur', () => {
    const lignes = lireImport(',,,\nDupont,Jean,,MPSI1,\n,,,MPSI1,', contexte);

    // Celui qui corrige un fichier de 194 lignes veut les voir toutes.
    expect(lignes).toHaveLength(3);
    expect(lignes.filter((l) => l.motif === null)).toHaveLength(1);
  });
});

describe('correspondance des classes', () => {
  it('fait de MP* le groupe mps', () => {
    // L'étoile se dit « s » : `MP*` est le groupe `mps` dans l'annuaire, et le
    // découvrir à la poussée rattacherait ses élèves à rien du tout.
    expect(normaliserClasse('MP*')).toBe('mps');
    expect(normaliserClasse(' MPSI 1 ')).toBe('mpsi1');
  });
});
