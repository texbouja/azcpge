# 0.66 — Les fichiers du Mur

Sadik, 20 oct. 2026 — en relisant le guide de rédaction pour les modèles
d'IA, qui devait dire qu'une image ne s'affiche pas dans un article :

> On commence par les publications dans le mur : elles doivent supporter les
> fichiers attachés, les images surtout. On ajoute pour l'occasion un
> mécanisme spécial pour une image d'illustration qui apparaît dans le corps
> du texte là où la place l'auteur et dans la carte de résumé. Son absence ne
> provoque pas d'erreur.

Et, sur la forme de l'illustration : **un champ du formulaire**, et
`![[illustration]]` dans le texte pour la placer.

## 1. Ce qui est

- Les **annonces** (libres, ou d'un cours) et les **articles** du blog
  (rubriques *Articles* et *Tutoriels*) sont du Markdown en base
  (`lms_annonces.texte`, `lms_articles.texte`), sans dossier : `![[nom]]` n'y
  montre qu'un repère (▣), et rien ne s'y joint.
- Les **publications** des cours ont leurs pièces (`lms_pieces`) : recopiées
  dans le compte `lms`, partagées par dossier avec leurs lecteurs, comptées
  au quota de l'auteur.
- Le **Mur** lit déjà le compte `lms` au nom du compte des tâches
  (`lib/mur/copie-de-files.ts`) : tous ceux qui entrent au Mur lisent la même
  chose, sans partage par groupe.

## 2. Ce qu'on fait

**Les fichiers d'une publication du Mur** — une annonce libre ou d'un cours,
un article, un tutoriel :

- **rangés dans le compte `lms`**, sous une racine *Mur* écrite par le seul
  compte des tâches : `Mur/<annee>/annonces/<id>/`, `Mur/articles/<id>/` ;
  une ligne par fichier en base (`lms_mur_fichiers` : l'objet, le nom, le
  nœud, le type, la taille, l'illustration) ;
- **servis par le socle** (`/api/lms/mur/<id>/fichiers/<nom>`,
  `/api/lms/blog/<id>/fichiers/<nom>`), **après les règles de lecture déjà en
  place** — celles de l'annonce, celles de l'article (brouillon : son auteur
  seul). Aucun partage par dossier : les règles d'accès ne se dédoublent pas ;
- **déposés par l'auteur** depuis son appareil, ou **depuis *Fichiers*** :
  le socle lit le fichier avec la session de l'auteur et le range dans
  `lms` ; c'est une copie, comme une pièce de publication ;
- **comptés au quota de l'auteur**, avec ses pièces de publications ;
- **effacés** avec la publication supprimée ; une publication retirée les
  garde, comme son texte.

**Dans le texte** : `![[nom]]` montre un fichier joint — une image, un SVG —,
comme dans un document des Éditeurs ; les fichiers joints se listent sous le
texte, à télécharger.

**L'illustration** :

- un champ *Illustration* du formulaire : on y dépose ou choisit une image ;
- `![[illustration]]` la place dans le texte, là où l'auteur l'écrit ; sans
  ce repère, elle ne paraît que sur la carte ;
- **sur la carte** de l'annonce ou de l'article, en vignette ;
- **sans illustration**, `![[illustration]]` ne montre rien, et la carte
  reste ce qu'elle est : aucune erreur, aucun repère.

**Le PDF d'un article** compose ses images jointes.

**Formats** : ceux des pièces de publications (images, PDF, documents
bureautiques…) ; un SVG se sert en image, sous une politique de contenu
fermée — il ne s'exécute pas, ni dans la page, ni ouvert seul.

## 3. Ce qu'on ne fait pas

- Les annonces nées d'une publication ou d'une activité : elles n'ont pas de
  texte à elles.
- Les pages d'un PDF dans le texte (`![[sujet.pdf#2]]`) : à l'écran, ce
  sont les planches qui le savent ; ici, le PDF se joint et se télécharge.

## 4. Les lots

| Lot | Ce qui se passe |
|---|---|
| 1 — la base | `lms_mur_fichiers` (migration additive, passée avant la bascule) ; la racine *Mur* |
| 2 — les routes | déposer (de l'appareil, de *Fichiers*), retirer, lister, servir ; le quota ; l'effacement avec la publication |
| 3 — les formulaires | *Pièces jointes* et *Illustration* dans l'annonce et l'article |
| 4 — la lecture | `![[nom]]`, `![[illustration]]`, la liste sous le texte ; la vignette des cartes ; au téléphone |
| 5 — le PDF et le guide | les images dans le PDF d'un article ; le guide de rédaction pour les modèles d'IA mis à jour |
