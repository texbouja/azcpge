# 0.36.3 — L'article s'enregistre seul

Sadik, 7 nov. 2026 : les éditeurs ne se comportent pas de la même façon
pour l'enregistrement, et l'utilisateur ne sait jamais quand il doit
enregistrer lui-même. Au blog, l'éditeur en plein écran cache le bouton
*Enregistrer*, et une touche de navigation fait perdre tout le travail.
« Mettre en place une sauvegarde automatique […] renommer *Enregistrer* en
*Publier*, bouton qui synchronise la version en édition (sauvegardée) avec
la version publiée. »

## Ce qui change

- **Ce qui s'écrit s'enregistre**, une seconde et demie après la dernière
  frappe, puis à la fermeture de la fenêtre, au départ de l'écran ou de
  l'onglet. Le pied de la fenêtre l'indique : *Modifié*, *Enregistré*,
  *Non enregistré*.
- **La version en édition** est gardée à part de la version publiée
  (`lms_articles.edition`) : les lecteurs continuent de lire la version
  publiée tant que l'auteur ne publie pas. Rouvrir l'article reprend la
  version en édition ; *non publié* le signale.
- **Un seul bouton, *Publier*** : la version en édition devient la version
  publiée, avec sa copie (0.36.2), et la version en édition est vidée.
  *Annuler* devient *Fermer*, puisque rien ne se perd.
- **Un article neuf** est gardé par le navigateur tant qu'il n'a pas de
  titre, de résumé et de texte (*Gardé sur cet appareil*), puis devient un
  brouillon de la plateforme, visible de son auteur seul.

## Où vit l'article

À la plateforme (Sadik, 7 nov., 0.42 § 2.2) : sa copie dans le compte
`lms` fait foi (0.36.2), et seule la fenêtre du blog l'écrit — ni *Files*,
ni un second éditeur. La version en édition n'a donc pas de concurrent.

## Ce qu'on ne fait pas

- Les pièces jointes partent toujours à la publication.
- Les autres éditeurs (annonces, sujets proposés, documents de Contenu,
  cahier) gardent leur comportement dans ce chantier.

## Lots

1. **La version en édition** : la colonne (migration 0172, additive,
   appliquée avant la bascule), sa route (`GET`/`PUT
   /api/lms/blog/:id/edition`, à qui peut modifier l'article), *Publier*
   qui la vide ; l'enregistrement de la fenêtre et le bouton *Publier*.
