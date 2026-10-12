# 0.34.1 — Le mur du centre

Sadik, 13 oct. 2026 :

> Une refactorisation de *Annonces* du LMS. La section portera le nom
> *Mur du centre* et le module *Flux* est renommé en *Annonces*.
> *Nouvelle annonce* peut être intégré comme un bouton dans l'écran
> *Annonces*. Celui-ci ajoute un champ de recherche en texte intégral dans
> toutes les annonces, doublé d'un filtre cumulable sur : matière, classe,
> prof…

## 1. La barre

La section **Mur du centre** n'a plus qu'une entrée, **Annonces** (l'écran
qui s'appelait *Flux*, même adresse `/lms/annonces`). *Nouvelle annonce*
quitte la barre : c'est un **bouton** en tête de l'écran, à qui peut
annoncer ; il ouvre la même modale. L'adresse `/lms/nouvelle-annonce`
disparaît.

## 2. La recherche

Un champ, en tête de l'écran : le **texte intégral** des annonces que le
lecteur peut lire, sur l'année en cours — le titre et le texte, et, pour
une annonce qui n'en a pas écrit, ceux de la publication ou le nom de
l'activité qu'elle annonce (ce que la carte montre).

- En **français**, sans égard aux accents ni aux terminaisons :
  « integrales » trouve « intégrale ».
- Chaque mot tapé est un **début de mot**, et tous doivent s'y trouver :
  « trigo form » trouve « formules de trigonométrie ».
- Par la base (`to_tsvector` / `to_tsquery`, configuration française
  sans accents) : la recherche porte sur toutes les annonces, pas sur la
  page chargée.

## 3. Le filtre

Le champ à critères cumulables des autres écrans (`ChampDeFiltres`) : deux
critères se cumulent, deux valeurs d'un critère s'additionnent. Les valeurs
proposées sont celles des annonces que le lecteur peut lire cette année.

| critère | les valeurs d'une annonce |
| --- | --- |
| **matière** | celle du cours ou de la publication annoncés ; pour une annonce libre, les matières que son auteur enseigne cette année |
| **classe** | les classes de son public, et celles des élèves nommés |
| **auteur** | son auteur |

**« Auteur » plutôt que « prof »** : le staff et le superStaff annoncent
aussi ; le critère dit ce qu'il trie.

## 4. Ce qu'on ne fait pas

- La recherche ne lit pas les commentaires.
- Ni index ni colonne de plus : une année d'annonces se lit d'un coup.

## 5. Les lots

| lot | | ce qui se montre |
| --- | --- | --- |
| 1 | la recherche française en base | migration 0129 : `unaccent`, la configuration `francais_sans_accents` ; additive, passée avant la bascule |
| 2 | la barre | *Mur du centre*, *Annonces*, le bouton *Nouvelle annonce* |
| 3 | la recherche et le filtre | au serveur et à l'écran ; épreuves ; poste et téléphone |

## 6. Recette (13 oct.)

En ligne, compte de recette de la scolarité (staff), 390 px et 1280 px :
la section *Mur du centre*, sa seule entrée *Annonces*, le bouton
*Nouvelle annonce* qui ouvre la modale, la recherche et le filtre ; aucun
débordement. La recherche et les valeurs du filtre éprouvées sur la base,
au regard du superStaff (l'annonce *Overleaf du centre* : Mathématiques,
MP*, MP1, MP2, son auteur ; « overleaf », « centre » la trouvent, « zzz »
non, « le » seul ne filtre pas). Mot de passe et sessions de la recette
retirés.
