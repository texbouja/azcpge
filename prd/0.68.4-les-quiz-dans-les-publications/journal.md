# Journal — 0.68.4

## 19 nov. 2026

**Contradiction.** `draft.md` : l'activité « adopte les mêmes catégories que
Mes cours ». Le dépôt fait l'inverse depuis 0.20.3 : `POST
/api/lms/publications` force `categorieId` à la catégorie de la nature
(`lms_categories.nature`), `LmsFormulaire` cache le champ pour une
cohorte, `LmsCours` cache `MenuCategories`. 5 publications d'activité en
catégorie de nature (3 `nature-ds`, 1 `nature-concentration`,
1 `nature-renforcement`). Question C et D du plan.

**Contradiction.** 0.68.2 a posé `lms_quiz_cours` et `cohortes.quiz` (ouvrir
un cours ou une activité aux quiz) ; la catégorie *Quiz* les rend sans
objet. Retrait prévu au lot 5, suppression des données au lot 7 (migration
destructive jamais dans le passage du déploiement).

**Question** posée à Sadik : A (le quiz, fichier de `Contenu/` ou base
seule), B (un fichier à plusieurs quiz dans la fenêtre), C (les 5
publications de nature), D (les catégories de nature). En attente.

**Réponse** de Sadik (19 nov.) : A — fichier de `Contenu/` ; B — on en
choisit un ; C — nature d'activité ≠ catégorie de publication : toute
activité publie dans les catégories de *Mes cours*, *Quiz* compris ; les 5
publications de nature y passent (correspondance proposée au plan,
Concentration → `synthese` à confirmer) ; D — catégories de nature gardées
dans *Paramètres*, usage à repenser plus tard.
