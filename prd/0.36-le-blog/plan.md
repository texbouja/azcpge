# 0.36 — Le blog

Sadik, 13 oct. 2026 :

> Un écran *Blog* dans *Mur du centre*. Une application de micro-blogging
> qui permettra aux profs et aux superStaff de publier des articles courts
> ou des informations pour les élèves. L'écran présente les cartes des
> articles avec un résumé (exigé de l'auteur) ; le clic sur une carte
> montre l'article sur la pleine largeur de la zone principale, avec un
> bouton de retour. L'écran reprend l'essentiel de celui des annonces, et
> la modale d'édition aussi, sauf qu'un article est destiné à tout le
> monde. Les articles peuvent être étiquetés : l'en-tête YAML peut être mis
> à contribution, ainsi que les étiquettes internes `#tag` (sans espace).
> Les étiquettes sont collectées dynamiquement, et un filtrage par
> étiquette peut se faire par clic sur l'une d'elles, dans une zone
> spéciale en pied de page.
>
> Tu es libre d'ajouter toute fonctionnalité qui a un sens pour une
> application de blog, mais qui reste légère et n'entrave pas la réactivité
> du site.

## 1. L'article

Un **article** : un titre, un **résumé** (obligatoire, texte simple, 300
caractères au plus), un texte (Markdown, formules, encadrés — l'éditeur de
*Planche*, en-tête YAML compris), un auteur, ses dates.

- **Qui écrit** : les professeurs et le superStaff — le droit `lms` ·
  `bloguer`. Le staff annonce, il ne blogue pas (rien ne le demande).
- **Qui lit** : tout le monde qui entre au mur — élèves, professeurs,
  staff, superStaff. Pas de public à choisir.
- **Pas de courrier** : un article se lit quand on vient le lire ; écrire
  à tout le centre à chaque article réveillerait trois cents téléphones.
- **Le blog traverse les années** : un article de l'an dernier se relit.

## 2. Les étiquettes

Deux sources, réunies :

- **l'en-tête YAML**, clé `tags` — une liste (`tags: [suites, oral]`) ou
  une chaîne (`tags: suites, oral`) ; l'éditeur la propose ;
- **les `#étiquettes` du texte** : un `#` en début de ligne de texte ou
  après une espace ou une parenthèse, suivi d'une lettre, puis de lettres,
  chiffres, `_`, `-` ou `/`, sans espace — `#suites`, `#oral/X-ENS`. Ni un
  titre Markdown (`# Titre`, `## Titre` : le `#` y est suivi d'une espace),
  ni ce qui est dans du code ou une formule, ni l'ancre d'un lien.

Une étiquette se compare **sans casse ni accents** (`#Séries` et `#series`
sont la même) et s'affiche telle que sa première occurrence l'écrit.

Elles se tirent du texte à chaque enregistrement, dans une **table
d'index** (`lms_articles_etiquettes`) : le texte reste ce que l'auteur a
écrit (AGENTS.md, *Données et présentation*), l'index sert le filtre et le
pied de page sans relire tous les articles.

## 3. L'écran *Blog*

*Mur du centre* › **Blog**, sous *Annonces*. L'essentiel de l'écran des
annonces :

- en tête, **Nouvel article** (à qui blogue), la **recherche** en texte
  intégral (titre, résumé, texte ; française, sans accents — 0129) et le
  **filtre** à critères cumulables : *auteur*, *étiquette* ;
- **les cartes** : le titre, l'auteur, la date, le **temps de lecture**
  (une donnée : `3 min`), le résumé, les étiquettes — un clic sur l'une
  filtre —, le compte de commentaires, la punaise d'un article épinglé, le
  menu ☰ ;
- **en pied de page, les étiquettes** : toutes celles des articles
  publiés, chacune avec son compte, les plus employées en premier ; un clic
  ajoute l'étiquette au filtre, un second la retire.

Les épinglés en tête, puis le plus récent ; par pages de vingt.

## 4. La lecture

Un clic sur une carte ouvre l'article **sur toute la largeur de la zone
principale**, à son adresse (`/lms/blog/<id>`, qui se partage) : ← *Retour*
(au blog, filtre et recherche gardés), le titre, l'auteur, la date
(*modifié* s'il l'a été), le temps de lecture, les étiquettes, le texte
rendu comme l'aperçu des éditeurs — les `#étiquettes` du texte y sont
cliquables — puis le **fil de commentaires** (0.23) : qui lit écrit,
l'auteur modère, un avis par heure au plus à l'auteur.

## 5. Le menu ☰ et la modale

Comme une annonce (0.34.3) : **Modifier** à l'auteur, **Épingler** au
superStaff (`tenir_le_mur`), **Retirer** à l'auteur et au superStaff.

La modale : titre, résumé, texte (l'éditeur de *Planche*). Deux boutons :
**Publier**, et **Brouillon** — un brouillon ne se lit que de son auteur,
marqué comme tel sur sa carte ; il se publie en le modifiant. Un article
publié qui repasse en brouillon quitte le blog.

## 6. Ce qu'on ne fait pas

- Pas d'image déposée : un article n'a pas de dépôt ; une inclusion
  `![[…]]` se lit par son nom (comme une annonce).
- Pas de publication programmée, pas de réaction, pas de compte de
  lectures, pas de flux RSS (le blog n'est pas public).
- Pas d'annonce automatique d'un article sur le mur.

## 7. Les lots

| lot | | ce qui se montre |
| --- | --- | --- |
| 1 | la base | migration 0131 : `lms_articles`, `lms_articles_etiquettes`, le fil `article`, le droit `bloguer` ; additive, passée avant la bascule |
| 2 | les étiquettes | les tirer de l'en-tête et du texte ; le temps de lecture ; épreuves |
| 3 | le serveur | lire (recherche, filtre, pages, étiquettes), écrire, modifier, brouillon, retirer, épingler, le fil ; épreuves |
| 4 | l'écran et la lecture | *Blog* dans la barre, les cartes, le pied de page, la modale ; la pleine largeur, le retour, les étiquettes du texte, les commentaires |
| 5 | recette | un article d'essai ; poste et téléphone |
| 6 | la lecture d'un document | Sadik, 13 oct. : l'article se lit comme un document publié (0.32.6) — la mesure, la table des matières, *Plein écran*, *Présentation* — et s'exporte en PDF comme lui ; l'en-tête de l'article et son fil dans la mesure du texte |

La liste et la lecture sont un même écran — la lecture garde la recherche,
le filtre et la position de la liste : elles forment un seul lot.

## 8. Recette (13 oct.)

En ligne, compte de recette de la scolarité (staff : il lit le blog, il
n'y écrit pas), deux articles d'essai écrits par le code du serveur **en
brouillon** — un brouillon ne se lit que de son auteur : personne d'autre
ne les a vus. 390 px et 1280 px, sans débordement :

- la liste : les cartes, *Brouillon*, le temps de lecture, les étiquettes
  de l'en-tête et du texte (`#pasuneetiquette`, dans du code, n'en est
  pas une) ; pas de *Nouvel article* au staff ;
- `#conseils` sur une carte filtre, un second clic défait ; la recherche
  « tableau » trouve le texte ;
- la lecture à `/lms/blog/<id>`, pleine largeur : titre, encadré, formule,
  tableau ; les `#étiquettes` du texte cliquables — `#méthode` revient à la
  liste filtrée ; *Retour* ; une adresse inconnue dit *indisponible* ;
- le menu de l'auteur (*Modifier*, *Retirer*) ; la modale remplie ; le
  titre corrigé d'un brouillon se relit aussitôt (défaut trouvé, corrigé,
  revu).

La base l'a été à part, dans une transaction annulée : publication,
recherche française, étiquettes sans casse ni accents, pied de page,
retour au brouillon qui vide l'index.

**Non éprouvé en ligne** — il y faut un compte qui blogue, et un article
publié se lit de tout le centre : *Nouvel article* et *Publier*, le pied
de page des étiquettes, le fil de commentaires, *Épingler*.

Articles d'essai, mot de passe et sessions de la recette retirés.

## 9. Recette du lot 6 (13 oct.)

Un brouillon d'essai à quatre titres, compte de recette. 390 px : le
texte sur la largeur de l'écran, la table derrière son bouton ; 1280 et
1600 px : le paragraphe à 576 px — 72 caractères —, centré, l'en-tête et le
texte alignés, la table en colonne à droite, le premier titre marqué avant
tout défilement. Le PDF se télécharge (titre, texte, encadré, formule).
Deux défauts trouvés, corrigés, revus : l'en-tête plus large que le texte ;
la table qui marquait le dernier titre d'un texte à peine plus long que
l'écran (Publications comprises). Brouillon, mot de passe et sessions
retirés.
