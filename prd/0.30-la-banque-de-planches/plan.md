# 0.30 — La banque de planches (ouvert à la discussion)

Sadik, 6 oct. 2026. Un fichier Markdown par thème, plusieurs planches
numérotées (`## Planche 3`), qu'on inclut sélectivement dans une planche de
colle par wikilink : `![[Séries entières#Planche 3]]`. Suite de 0.22.9,
qui pose le dépôt de la séance et la syntaxe `![[ ]]`.

## Arbitré (6 oct.)

1. **Les planches d'un fichier sont numérotées** : `## Planche 1`,
   `## Planche 2`… — le titre est l'ancre, unique dans son fichier.
2. **Un fichier entré dans la banque est gelé.** Et **l'inclusion
   intègre** : le contenu ciblé est **copié dans la planche de colle** au
   moment de l'inclusion, pas lié — sinon les rapports PDF se
   fausseraient.
3. **L'édition des `.md` se fait hors plateforme** pour l'instant, sans
   fermer la porte à une édition interne. À explorer : **WOPI**, pour ouvrir
   un `.md` de *Files* (Bulwark) dans CodeMirror. Un **composant CodeMirror
   complet**, avec un rendu Markdown + KaTeX, entrera dans la plateforme ; ce
   rendu pourrait se **publier dans le LMS**.
4. **Renommer** relève du gel : un fichier de la banque ne se renomme pas.

## À discuter

- **Où vit la banque** : un dossier `Banque/` dans le Drive du colleur (les
  siens, partageables plus tard avec les collègues de la matière), ou un
  espace commun du LMS.
- **L'intégration** : au geste d'insertion, le texte de la section (jusqu'au
  titre suivant de même niveau) remplace le wikilink dans la planche ; les
  images que la section inclut entrent au dépôt de la séance. La trace de la
  source (`Séries entières#Planche 3`) se garde-t-elle, en commentaire ou en
  métadonnée ?
- **Les inclusions dans la banque** : une section qui en inclut une autre —
  profondeur bornée, cycles refusés.
- **WOPI** : ce que le fork en sert déjà (`lib/wopi`), et ce qu'un éditeur
  Markdown y demanderait.
- **Le composant Markdown + KaTeX** : son rendu à l'écran doit-il suivre
  celui de Typst (mêmes conventions de formules, mêmes environnements) ?
- **Publier le rendu dans le LMS** : une publication de type « document
  Markdown » ?
