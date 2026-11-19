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

**Chemin écarté** : publication *Quiz* liée directement à une ligne
`formulaires`, le fichier de `Contenu/` venant au lot 6. Abandonné : avec
l'arbitrage A le fichier fait référence ; le poser après aurait imposé une
seconde migration de chaque quiz publié entre-temps. Le lien passe par
`lms_documents_publies` (le fichier) et `lms_publications.formulaire_id`
(l'instance notée).

**Contradiction** (lot 1) : `lireUnFormulaire` rognait les choix ; le quiz
des normes a un choix à espace finale (`qwr3j41`), porté par ses copies.
L'import garde désormais les choix tels qu'écrits, la bonne réponse se
reconnaît aux espaces près.

**Contradiction** (lot 2, bascule) : `next build` sort en `heap out of
memory` (V8 ~2 Go) deux fois de suite après l'ajout de
`app/api/lms/contenu/quiz/**`. Rien de serveur n'entre dans un bundle
client (les imports de `formulaires/en-base` y sont des `import type`) :
plafond atteint, pas défaut. `NODE_OPTIONS=--max-old-space-size=4096` sur
la seule étape de construction du `Dockerfile` (commit `build(docker)`).

**Contradiction** (lot 2) : `nomLibre` numérote avant la dernière
extension — `Normes.quiz (2).json` ne serait plus reconnu (`QUIZ`).
`nomDeQuiz` numérote avant `.quiz.json`.

**Chemin écarté** (lot 5) : migrer le quiz des normes par un script. Son
fichier doit naître dans les Files de l'auteur : il aurait fallu un jeton à
son nom. Retenu : `migrerLesQuizDeLAuteur`, déclenché par `GET
/api/lms/cours` dans la session de l'auteur (une requête de garde,
`aDesQuizDAvant`, puis le travail sans retarder la réponse).

**Chemin écarté** (lot 7) : retirer les clés de locale par un aller-retour
JSON. `fr` et `en` portent un doublon antérieur (`erreur_date_invalide`) que
le parseur fond, les 25 autres langues sont en CRLF qu'une lecture en mode
texte convertit. Retrait ligne à ligne, `newline=''`.
