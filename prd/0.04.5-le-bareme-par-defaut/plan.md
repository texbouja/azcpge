# 0.04.5 — Le barème par défaut

Sadik, 25 oct. 2026, sur la note de la carte d'un élève dans *Mes classes* :

> Il faut une pondération. Les moyennes peuvent continuer à être calculées
> sur l'année. Applique la grille CCMP. Fais-en le défaut dans la
> plateforme pour la filière MP.

## 1. Ce qui est

- La carte montre une moyenne **simple** des moyennes de matière de
  l'année : un aperçu, sans coefficient de matière.
- Le catalogue porte trois barèmes MP (CCS, CCMP, X), vérifiés. Aucun n'est
  « par défaut » : la règle 12 (0.04) veut qu'un barème ne décide de rien —
  les coefficients vivent dans le conseil, qui recopie une grille.

## 2. Ce qu'on fait

- **Un barème par défaut par filière**, au catalogue (`baremes.par_defaut`,
  un au plus par filière) ; CCMP pour MP (MPSI et MP). Il se marque dans
  l'écran *Barèmes*.
- **La carte de *Mes classes*** : la moyenne des matières de l'année,
  **pondérée par le barème par défaut** de la filière de la classe ; une
  matière qu'il ne porte pas ne pèse pas. Sans barème par défaut, la
  moyenne simple, comme avant. L'infobulle dit le barème.
- **Le conseil** : le barème par défaut vient en tête de *Charger une
  grille*, rien de plus. La règle 12 tient : le conseil recopie, et décide.

## 3. Les lots

| lot | |
| --- | --- |
| 1 | la base (migration 0146, additive) ; la carte ; l'écran *Barèmes* ; le conseil |
| 2 | bascule ; recette sur téléphone |
| 3 | un sélecteur de grille dans *Mes classes* ; « Barèmes » devient « Coefficients » (Sadik, 25 oct.) |
| 4 | chez le professeur, *Mes classes* ne montre que les classes qu'il enseigne ; le sélecteur prend la place des boutons (Sadik, 25 oct.) |

## 4. Le sélecteur, et le nom (lot 3)

Sadik, 25 oct. : « ajoute un sélecteur de grille de coefficients dans
l'écran *Mes classes* pour les professeurs. La source, c'est les grilles
posées par la direction dans *Paramètres*, et les noms des grilles en
proviennent. » Puis : « la grille des coefficients n'est jamais appelée
barème en prépas. Le barème est le détail des notes dans un devoir, question
par question. »

- **Le sélecteur** : un par filière des classes montrées, ses grilles par
  leur nom, et *Sans coefficients* ; la grille par défaut au départ ; le
  choix retenu par navigateur.
- **Le nom** : l'onglet *Paramètres › Barèmes* devient *Coefficients*, et
  les textes qui désignaient la grille disent « grille ». Le barème d'un
  devoir — sur combien la copie est notée, une note hors barème — garde son
  nom. Le code garde le sien (`baremes`) : renommer une table ne change rien
  pour personne.

## 5. Les classes du professeur (lot 4)

Sadik, 25 oct. : « Dans *Mes classes*, un prof ne peut voir que les notes
dans ses classes. Lui montrer les boutons des autres classes ne sert à
rien. Supprime ses boutons, mets à leur place le sélecteur des
Coefficients. »

- **Ses classes seules** : l'écran demande les classes enseignées
  (`/api/sis/classes?enseignees=1`) ; celles qu'ouvrent une cohorte de
  colle ou l'encadrement TIPE n'y viennent plus. La route garde sa réponse
  entière pour les autres écrans.
- **Les boutons** : seulement quand il y a plus d'une classe. Sans eux, le
  sélecteur des coefficients vient en tête de la barre.
