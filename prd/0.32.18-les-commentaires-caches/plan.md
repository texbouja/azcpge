# 0.32.18 — Les commentaires cachés

Sadik, 6 nov. 2026 : « Le rendu markdown laisse passer des commentaires
HTML en verbatim (dans les Rapports de colles, certainement ailleurs). »

Un colleur avait mis en commentaire le titre de sa planche et une question
(`<!-- … -->`) : la carte du rapport, chez la direction et chez l'élève,
les montrait en clair, balises comprises.

## La règle

**Un commentaire est une note de l'auteur ; aucun lecteur ne le voit.**
Partout où un texte s'affiche ou se compose — messages, énoncés des
rapports, publications, visionneuse, planches, PDF. Et ce qu'il tient n'est
pas de l'énoncé : un fichier inclus dans un commentaire (`![[…]]`) n'est ni
montré, ni envoyé à l'élève, ni recadré.

- Le **code** garde ses commentaires : ils en font partie.
- Un commentaire **jamais fermé** cache la suite, comme dans un navigateur.
- **Rien ne s'enregistre autrement** : le texte reste tel que l'auteur l'a
  écrit ; il retrouve ses commentaires en éditant.

## Où ça fuyait

| | |
| --- | --- |
| messages, observations, énoncé d'une carte de rapport | en clair — le défaut signalé |
| rendu Markdown (publications, visionneuse, planches) | caché, sauf un commentaire ouvert au milieu d'une phrase et traversé d'une ligne vide |
| PDF (rapport, planche) | caché ; mais un fichier inclus en commentaire était composé quand même |

## État — livré le 6 nov. 2026

Livré tel que prévu. Vérifié par les tests : le texte de la planche
signalée (un titre et une question en commentaire, sur plusieurs
paragraphes), un commentaire traversé d'une ligne vide, un fichier inclus
en commentaire, le code qui garde les siens. Non vu en ligne au moment du
dépôt.
