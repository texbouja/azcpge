# 0.42.2 — *Partagés avec moi*, sans relire les Drives

## Ce qui était

*Files* garde la liste de chaque compte trente secondes, puis demande à
Stalwart s'il a changé (`FileNode/changes`, 0.42, lot 3). S'il a changé,
la liste se relit en entier : l'état, puis tous les nœuds, en trois
allers-retours.

Depuis le lot 10.5 de 0.42 (8 nov.), les publications vivent chez leurs
auteurs : un élève reçoit les Drives de ses professeurs (cinq en MP*), et
non plus le seul compte `lms`. Le Drive d'un professeur change à chaque
enregistrement : *Partagés avec moi* relisait, à chaque ouverture, le Drive
entier de chaque professeur (Sadik, 9 nov. : « la lenteur est revenue »).

## Ce qui change

Les changements et les nœuds changés viennent d'**un seul aller-retour**
(`FileNode/changes`, puis `FileNode/get` par référence arrière sur
`/created` et `/updated`), et s'appliquent à la liste gardée
(`lib/files/changements.ts`). Un changement que l'on ne voit pas — un
fichier privé du professeur — ne coûte plus rien.

La liste se relit encore en entier quand un **dossier** change, paraît ou
disparaît (un partage hérité peut changer tout ce qu'il y a dessous), quand
un nœud paraît sous un parent inconnu, ou au-delà de 256 changements.

## Lots

1. Les changements appliqués à la liste gardée — éprouvés sur Stalwart
   v0.16.24 (compte des tâches, nœud d'essai détruit).
2. La session sans barre finale : plus de redirection devant chaque appel
   JMAP du navigateur.
3. Les racines du Drive du centre : une seule demande en vol, dans le
   navigateur et dans le socle.
