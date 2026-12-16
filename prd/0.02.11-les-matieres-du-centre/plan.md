# 0.02.11 — Les matières du centre

Sadik, 16 déc. 2026 : « Ajoutes un réglage dans les paramètres de la
direction. Les matières déjà présentes restent mais il faut donner le moyen
d'en ajouter ou de modifier le nom d'une matière déjà présente. Une
modification doit bien sûr se répercuter sur toutes les données de la
base. »

## Ce qui était

La table `matieres` (nom, nom court, rang) ne s'écrivait que par migration
(0006, 0007, 0008, 0148). Aucun écran.

## Ce qu'on fait

- **Paramètres › SIS › Matières** (écran `matieres`, migration 0209) : la
  direction et sisadmin@ y renomment une matière — nom et nom court — et en
  ajoutent une, en fin de liste. Une matière ne se retire pas : ses notes,
  ses séances et ses cours la désignent.
- **Le renommage se lit partout d'un coup** : vingt et une colonnes
  désignent la matière par son identifiant et la lisent par jointure. La
  copie en texte des affectations (`affectations.matiere`, l'ancienne forme,
  encore écrite) se récrit ; les calendriers des classes qui la portent se
  republient.
- **La clé des groupes reste** : les groupes Stalwart du LMS
  (`maths-mpsi`), les espaces communs et leurs dossiers (`lms_dossiers`)
  dérivent du nom court. Une colonne `matieres.cle` le fige au premier
  renommage ; vide, le nom court en tient lieu. Une matière neuve prend son
  nom court pour clé, et n'en prend pas une déjà tenue.
- **Doublons refusés**, nom et nom court, sans égard à la casse.

## Ce qui ne suit pas

Ce qui n'est pas une donnée de la matière, mais un texte écrit à son nom :

- les dossiers de *Fichiers* nommés par la matière (*Mes publications*, le
  cahier de textes) : ils sont à leurs auteurs ; une publication neuve va
  dans un dossier au nom nouveau ;
- les dossiers des sujets proposés (`lms_sujets_proposes.matiere`), nommés
  dans *Fichiers* ;
- les libellés libres, les traces, les lettres déjà écrites.

## Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — **l'écran** | la colonne `cle` et les droits (0209), les lectures du LMS par la clé, la route, l'onglet *Matières* |
