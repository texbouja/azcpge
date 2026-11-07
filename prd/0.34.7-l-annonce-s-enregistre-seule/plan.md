# 0.34.7 — L'annonce s'enregistre seule

Sadik, 7 nov. 2026 : la règle de 0.36.3 — ce qui s'écrit s'enregistre
seul, *Publier* met en ligne — vaut pour les annonces du Mur, qui est à la
plateforme (0.34.6).

## Ce qui change

- **Une seule règle d'enregistrement** pour l'article et les annonces : la
  pause de la frappe, la fermeture de la fenêtre, le départ de l'écran ou
  de l'onglet enregistrent ; le pied de la fenêtre le dit (*Modifié*,
  *Enregistré*, *Gardé sur cet appareil*, *Non enregistré*, *non publié*).
  *Annuler* devient *Fermer* ; le bouton s'appelle *Publier* partout.
- **Une annonce neuve** — du Mur ou d'un cours — se garde sur l'appareil
  jusqu'à *Publier*, et se reprend à la réouverture. Elle n'a pas de
  brouillon sur le serveur : elle ne paraît qu'une fois, et prévient son
  public en paraissant.
- **Une annonce parue**, réécrite par son auteur, a sa version en édition
  (`lms_annonces.edition`, migration 0174) : son public lit l'annonce parue
  tant que l'auteur ne publie pas ; *Publier* la recopie et la vide.

## Lots

1. **L'enregistrement partagé, les annonces** : `useEnregistrementAuto`,
   la fenêtre de l'article qui l'emploie, les deux fenêtres d'annonce, la
   version en édition d'une annonce (migration 0174, additive, avant la
   bascule).
