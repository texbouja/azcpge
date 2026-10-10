# 0.20.3 — journal

## 10 oct. 2026

**Question** : la catégorie d'une publication d'activité ? — **Sadik** : la nature ; les catégories de cours sont figées, les natures non. Et une clause change : une nature ne paraît dans la barre qu'avec du contenu.

**Question** : qui crée les natures ? — **Sadik** : superstaff et sisadmin@, dans *Paramètres* — « ce serait la pagaille » ; qui en veut une autre la demande. L'entrée *Nouvelle nature* de la modale, demandée d'abord, disparaît.

**Question** : une nature ne paraissant qu'avec des publications, d'où le professeur publie-t-il la première ? — **Sadik** : la nature paraît dès sa première activité ; *Nouvelle activité* en tête de la section.

**Question** : l'élève ? — **Sadik** : par nature, comme le professeur.

**Relevé** : aucune activité de professeur en base (seules les cohortes officielles : 66 colles, 16 simulations, 14 TP). *Soutien* n'a qu'une série, vide. `lms_publications.categorie_id` et `matiere_id` sont exigés : une catégorie par nature garde intact le chemin de la publication, plutôt qu'une catégorie rendue facultative à travers tout le LMS.

**Relevé** (lot 1) : les rangs de `lms_categories` sont uniques (`lms_categories_rang`), et la route des catégories de *Mes cours* retirait toute catégorie absente de sa liste : elle aurait effacé celles des natures. Elle ne touche plus qu'aux catégories sans nature ; les natures, rangées à partir de 101, s'écartent à 2000 le temps d'une réécriture.

**Relevé** : la classe DÉMO est une classe de démonstration, que la modale d'activité écarte (`classes.demonstration`) : la recette côté élève a posé l'élève DÉMO membre de l'activité d'essai directement en base, sans toucher un élève réel ; l'activité ne cochait que la classe ECS1, sans élève.

**Relevé** (recette en ligne) : *Paramètres › Natures* (superstaff) — les cinq natures et leurs pastilles ; ajout puis retrait d'une nature par l'API, relus. Professeur DÉMO — la barre : *Nouvelle activité*, *Archives* ; la modale : nom et nature sur une ligne, aucune série, la seule matière *Maths*, les cinq natures ; activité *Recette atelier* (Atelier) formée → sa page ; la barre gagne *Atelier* ; publier : aucun choix de catégorie, la publication porte `nature-atelier` (pastille « At »). Élève DÉMO — la barre : *Atelier* seule ; la liste, l'activité et sa publication, au téléphone. Publication, dossiers `lms`, activité et série détruits ; aucune activité de professeur ne reste.
