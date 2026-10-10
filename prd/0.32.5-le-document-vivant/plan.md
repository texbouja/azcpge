# 0.32.5 — Le document vivant

Sadik, 10 oct. 2026, revenant sur 0.32.4 :

- l'éditeur garde le texte en cours dans un **cache** ; il ne s'écrit dans
  Files que par un geste : **Enregistrer** ;
- la barre du haut de l'éditeur imite le **fil d'Ariane** d'un onglet de
  VS Code — `Contenu › Cours › Suites.md`, chaque étape ouvrant la liste
  de ce qu'elle contient ;
- **plus de copie figée** : la publication montre le document tel qu'il
  est enregistré, rendu à la volée. Les élèves suivent un cours qui
  s'écrit séance après séance ; rien d'autre n'est demandé pour cela ;
- la lecture se fait **dans l'application**, le rail et la barre latérale
  restant à leur place, comme les rapports de colle dans le SIS ;
- *Présentation* et *Plein écran* restent.

## Ce que voit le professeur

**L'éditeur.** La frappe ne touche plus Files : le texte vit dans le
cache, et survit à un rechargement, à un autre document ouvert entre-temps.
Le nom du document porte un point tant que le cache diffère de ce qui est
enregistré. *Enregistrer* (et `Ctrl+S`) l'écrit.

Le cache est **celui du navigateur** : un brouillon commencé sur un poste
ne se retrouve pas sur un autre — seul ce qui est enregistré voyage.

**Le fil d'Ariane** remplace la liste déroulante des documents :
`Contenu › Banque › Algèbre › Planche 3.md`. Un clic sur une étape ouvre
ce qu'elle contient — ses dossiers, à déplier, et ses documents.

**Publier un document** le lie à la publication, sans le copier : chaque
*Enregistrer* est aussitôt ce que lisent les élèves. Ce que le cache
garde, eux ne le voient jamais.

## Ce que voit l'élève

Le document est une ligne de la publication. L'ouvrir l'affiche dans la
page — rail et barre latérale en place —, à la taille de l'écran ; ses
images à leur place ; *Présentation*, *Plein écran*, et le **PDF**,
composé au moment où on le demande, depuis ce qui est enregistré.

## Comment l'élève lit ce qui est chez le professeur

Le document reste dans les Files du professeur, que l'élève ne peut pas
ouvrir. Le socle le lit **au nom du professeur**, pour qui peut lire la
publication, et ne rend que ce document et les images de son dossier —
rien d'autre de ses Files.

## Ce qu'on ne fait pas

- Un document supprimé ou sorti de `Contenu` ne se lit plus : la ligne
  le dit introuvable.
- Les planches de la banque appelées dans le texte restent nommées (▣) à
  l'écran ; le PDF les porte.
- Les pièces ordinaires (PDF, fichiers du disque) ne changent pas.

## Ce que devient 0.32.4

Joindre depuis Contenu **lie** désormais, et ne copie plus. Le seul
document joint en copie figée (*DS 2*, de Sadik) se lit toujours ; le
joindre de nouveau le rend vivant.

## Les lots

| lot | | |
| --- | --- | --- |
| 1 | Enregistrer | le cache, le point, *Enregistrer* et `Ctrl+S` |
| 2 | le fil d'Ariane | la barre du haut, à la VS Code |
| 3 | le document lié | joindre lie ; le socle lit le document, ses images et son PDF au nom de l'auteur |
| 4 | la lecture dans la page | `…/p/<publication>/d/<document>` ; au téléphone |
