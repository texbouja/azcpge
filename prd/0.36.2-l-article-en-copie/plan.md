# 0.36.2 — L'article en copie

Sadik, 1ᵉʳ nov. 2026 :

> « Le bouton “Depuis Contenu” dans LMS utilise la même modale que “Depuis
> Fichiers” au lieu de se transformer en une liste déroulante qui redessine
> la modale et peut devenir potentiellement très longue. Ne montre que les
> md et garde le filtrage. »
>
> « Dans le Mur, garde Message et la textarea toujours visibles, enlève
> “Texte” et transforme “Document de Contenu” en un bouton “Depuis
> Contenu” qui lance la même fenêtre que le bouton du LMS, mais qui ouvre
> le fichier sélectionné dans la zone de texte et devient ainsi éditable.
> Une copie est créée dans un dossier partagé spécial (Articles et
> Tutoriels) pour l'article, que le fichier original ait été changé ou pas.
> Un article publié ne peut plus être retiré par son auteur. »
>
> « Dans Sujets de concours, “Depuis Contenu” adopte la même modale que
> LMS. Il manque un bouton pour charger depuis le disque local. »

Réponses aux questions : « La vérité vient de la copie, Articles et
Tutoriels sont deux dossiers séparés. » — « Tout article. » — « Copier le
projet en entier, mais dans ce cas rendre ses fichiers individuellement
éditables, soit sous forme d'onglets soit depuis une liste déroulante qui
charge le contenu dans la zone de texte. »

Ce chantier remplace le lien vivant de 0.32.15, lot 5 (l'article lié à
Contenu) : un article ne lit plus le Contenu de son auteur.

## 1. La fenêtre « Depuis Contenu »

La fenêtre de *Depuis Fichiers* (0.13.3), partagée : en-tête, recherche
sans accents ni casse, liste. *Depuis Contenu* y montre les `.md` que
`/api/lms/contenu` rend — les siens et ceux qu'on lui partage —, le chemin
sous le nom. Trois appelants : le formulaire du LMS, la proposition de
sujet, l'article du Mur.

## 2. La proposition de sujet : depuis le disque

*Ajouter des fichiers*, comme au LMS : un `.md` naît dans `Contenu/` et
devient le document de la proposition ; un PDF se dépose dans `Contenu/`
et se joint comme un PDF de Files (`POST /api/lms/contenu/deposer`).

## 3. La copie de l'article

**Où.** Dans le compte `lms`, deux racines : `Articles/` et `Tutoriels/`,
partagées en entier au titulaire du compte des tâches, comme `Mur/`
(0.66). Un dossier par article, à son titre ; dedans, ses documents à leur
chemin — la racine d'un projet et ses pages, sous-dossiers compris — et
leurs images.

**Ce que tient la base.** `lms_articles.copie` (migration 0163) : le
FileNode du document principal de la copie. Son dossier est son parent.
`texte` garde le texte enregistré, pages d'un projet comprises : la
recherche et le temps de lecture s'en servent. `document` (0162) n'est plus
écrit ; il se retire quand la reprise (§ 5) est faite.

**La lecture.** L'article ouvert, ses images, son PDF se lisent dans la
copie, au nom du compte des tâches ; un projet s'y déroule comme dans le
Contenu (`arbreDuProjet`).

## 4. La modale de l'article

- Titre, public, résumé, puis la **zone de texte, toujours visible** :
  plus d'onglets *Texte* / *Document de Contenu*.
- **Depuis Contenu** ouvre la fenêtre du § 1 ; le document choisi se
  charge dans la zone de texte. Une racine de projet amène le projet
  entier : une **liste déroulante** des pages charge chacune dans la zone,
  chacune éditable. Les images des dossiers du projet sont copiées à
  l'enregistrement.
- À la réouverture, la modale lit la copie, pages comprises.

## 5. La reprise des articles existants

Tâche `copier-les-articles` : chaque article sans copie en reçoit une — son
texte, ou le document lié (projet entier, images comprises), lu au nom de
l'auteur. Un document disparu se dit au journal de la tâche ; l'article
reste tel quel, et se lit comme avant.

## 6. Le retrait

Un article **publié** ne se retire plus par son auteur : seul qui tient le
Mur le retire. Plus de bouton *Brouillon* (Sadik, 1ᵉʳ nov.) : un article
se publie, puis se réédite et s'enregistre. Un brouillon d'avant reste à
son auteur, qui le publie ou le retire.

**Confirmé le 7 nov.** (0.42, § 2.2) : le Mur est à la plateforme, ses
articles comme ses annonces ; ce qui y paraît ne se retire plus par son
auteur. La copie fait foi, dans le compte `lms`. Depuis 0.36.3, un article
neuf redevient brouillon le temps d'être écrit — l'enregistrement
automatique l'exige ; le bouton *Brouillon* ne revient pas.

## 7. Le sujet de concours, mis en conformité

Sadik, 1ᵉʳ nov. : les sujets suivent le même principe — la proposition
reste dans les Files de son auteur, même venue du disque ; c'est la
validation qui la copie sous la racine des sujets (*Sujets de concours*,
0.64.1, déjà ainsi). Qui valide peut **mettre en conformité** avant :
la fenêtre de la proposition, la fiche éditable, le texte dans l'éditeur,
un PDF à écarter ; *Publier* y publie. La correction va au sujet publié et
à la proposition ; les fichiers de l'auteur ne bougent pas.

## Lots

1. La fenêtre « Depuis Contenu » partagée.
2. La proposition de sujet : depuis le disque.
3. Migration 0163 (`copie`).
4. La copie : écriture, lecture, modale.
5. La reprise des articles existants.
6. Le retrait refusé à l'auteur d'un article publié.
7. Le sujet mis en conformité avant sa publication.
8. Le lien vivant retiré du code (7 nov.) : plus aucune lecture de
   `document`, la tâche de reprise effacée, la colonne hors du schéma.
9. La migration 0173, qui efface la colonne — dans un passage à part,
   après la bascule du lot 8.

## Clôture du lot 7

**7 nov. 2026, sans recette** : Sadik lève les recettes. Reste le retrait
de la colonne `document` (§ 3) — le code qui la lit en repli, puis, dans un
passage à part, la migration qui la supprime.
