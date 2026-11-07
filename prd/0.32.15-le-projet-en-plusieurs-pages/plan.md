# 0.32.15 — Le projet en plusieurs pages

Sadik, 31 oct. 2026 :

> « Un chantier annexe à celui de l'éditeur Markdown et aux différentes
> méthodes de publication (LMS et Mur) : le support des publications
> multi-pages web avec une TOC commune. Pour éviter les pages web trop
> chargées, on découpe une publication en un projet en plusieurs fichiers
> et on utilise YAML pour expliciter l'architecture du projet et sa TOC.
> La même technique est utilisée dans mon app azprose. »

## 1. Le projet

Un **projet** est un document Markdown **racine** dont l'en-tête YAML
(0.32.7) déclare le sommaire, et les documents qu'il nomme. La syntaxe est
**celle d'azprose** (`src/lib/toc-declared.ts`) : un projet écrit dans
azprose se publie tel quel.

```markdown
---
type: cours
sommaire:
  - suites-definitions
  - suites-convergence
  - fichier: suites-exercices
    titre: Exercices
  - fichier: annexes/rappels
    sommaire:
      - annexes/inegalites
---
# Les suites réelles
```

- `sommaire:` (synonyme `toc:`) — la liste **ordonnée** des pages : une
  chaîne (le nom du fichier, sans `.md`, ou un chemin relatif à la racine),
  ou `{ fichier, titre }` pour un libellé explicite. Une entrée peut porter
  son propre `sommaire:` : l'arbre s'imbrique.
- `parent:` — côté page, le chemin d'**une** page parente. Il ne sert qu'à
  remonter jusqu'à la racine quand on ouvre une page seule ; la structure
  est celle du sommaire de la racine.
- **Aucune déduction** : l'architecture est ce que l'auteur déclare, jamais
  ce qu'une analyse de liens devine (la leçon d'azprose).
- **Garde-fous** d'azprose : profondeur 8, anti-cycle, entrée introuvable
  montrée comme telle — jamais une erreur qui empêche de lire le reste.
- Un document sans `sommaire:` est un document d'une page, comme
  aujourd'hui.

**Les liens entre pages** : `[[suites-convergence]]` ou
`[[suites-convergence|la convergence]]`, éventuellement
`[[suites-convergence#Théorème]]`, ouvrent la page du projet (et son
titre). Hors projet, un tel lien se lit comme son libellé. Les inclusions
`![[…]]` ne changent pas.

## 2. La lecture (Sadik, 31 oct.)

> « En Markdown, la TOC est toujours insérée à droite avec la même
> disposition actuelle. S'il s'agit d'un projet multipage, la TOC montre
> toujours la liste complète du projet, sachant qu'il y a un fichier racine
> du projet. Le système est similaire à Sphinx et aux sites de partage de
> documentation technique. »

- **La TOC à droite**, celle de la visionneuse (`VisionneuseMarkdown` :
  colonne au large, liste flottante en dessous) : pour un projet, elle
  montre **le projet entier** depuis sa racine — les pages dans l'ordre du
  sommaire, et, dépliés sous la page lue, ses titres. La page lue se
  distingue ; un clic sur une page l'ouvre.
- **Une page à la fois** : la page web ne porte que la page lue ; les
  autres se chargent quand on les ouvre.
- **Ouvrir une page seule** (un lien partagé, un `[[…]]`) montre quand même
  le projet entier : sa racine se retrouve par `parent:`, ou parce que la
  page est dans le sommaire de la racine publiée.

## 3. Le PDF

**Le YAML de la racine impose l'ordre** : le PDF compose la racine puis
chaque page, dans l'ordre du sommaire, en un seul document.

## 4. Où vit un projet, et comment il se publie

Le projet vit dans le **Contenu** de son auteur, comme tout document
(0.32.8) : la racine et ses pages, dans son dossier et ses sous-dossiers ;
les images à côté, comme aujourd'hui.

- **LMS** : publier la racine la **lie** à la publication (0.32.5) ; ses
  pages se lisent avec elle, vivantes, au nom de l'auteur — rien que les
  documents que le sommaire nomme, et les images de leurs dossiers.
- **Mur** (articles, tutoriels) : **lié à Contenu de la même façon**
  (Sadik, 31 oct.) — l'article désigne la racine d'un projet de l'auteur,
  lu vivant. L'article d'une page garde son texte en base, comme
  aujourd'hui.
- **L'éditeur** : ouvrir une page d'un projet montre, dans la visionneuse,
  la TOC du projet entier, et `[[…]]` y navigue.

## 5. Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — **le sommaire lu** | un module pur : de la racine (ou d'une page, par `parent:`) à l'arbre du projet ; les garde-fous ; éprouvé sur le guide d'azprose (`docs/user/index.md`) |
| 2 — **la TOC du projet, dans l'éditeur** | la visionneuse montre le projet entier à droite ; `[[page]]` navigue |
| 3 — **le projet publié dans le LMS** | une publication liée à une racine : la TOC du projet, une page à la fois, l'adresse qui porte la page |
| 4 — **le PDF du projet** | toutes les pages, dans l'ordre de la racine |
| 5 — **le projet dans le Mur** | un article ou un tutoriel lié à une racine de Contenu |
| 6 — **recette** | au bureau et au téléphone : un projet de trois pages, publié au LMS et au Mur, lu par un élève |

## 6. Hors de ce chantier

- La recherche plein texte dans un projet.
- Un projet qui mêlerait des documents de plusieurs auteurs.

## Clôture

**Clos le 7 nov. 2026.** Ce qui restait (« migration 0162, bascule, recette ») est fait : le lien vivant de l'article à Contenu (lot 5) est remplacé par la copie de 0.36.2 ; la migration 0162 est passée.
