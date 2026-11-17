# 0.68 — journal

## 17 nov. 2026

**Question → réponse (Sadik) — où vivent sondages et quiz.** « Sondage gagne
sa section dans le Mur avec le titre Formulaires (avec plusieurs écrans à
venir, le premier sera Restauration) mais les quiz (QCM, à valeur
pédagogique) me semblent trouver mieux leur place dans LMS. Oui, l'intégration
de KaTeX et markdown-it est essentielle. Les notes des quiz sont collectées
dans le SIS mais ne contribuent pas aux bulletins, comme les simulations. »

**Relevé — les bornes de 0.20.** « Carnet de notes, évaluation intégrée :
jamais au LMS — le SIS tient les notes » : les notes des quiz vont au SIS,
le LMS ne les tient pas. « Qui a lu quoi : jamais » : un quiz sait qui a
répondu, pas qui a ouvert.

**Chemin écarté — `survey-creator` (l'éditeur de SurveyJS).** Licence
commerciale ; l'éditeur sera écrit au dépôt.

**Question ouverte** — l'anonymat des sondages, qui crée quoi, ce que le
professeur lit d'un quiz, ce qu'est *Restauration*.

**Question → réponse (Sadik, 17 nov.) — les arbitrages.** « Tu as tous les
accords ; pour les éventuels arbitrages qui restent, tu peux prendre les
décisions qu'il faut. Je jugerai sur le livrable. » Tranchés ici :

- **L'anonymat** est un choix du formulaire, et il est réel : une réponse
  anonyme ne porte pas son auteur ; que la personne a répondu se garde à
  part (pour ne pas répondre deux fois, et pour les rappels). Une réponse
  anonyme ne se modifie pas.
- **Qui crée** : les quiz, les professeurs, pour leurs classes et leurs
  activités (le droit de publier au LMS) ; les formulaires du Mur, la
  direction (et l'administration, qui voit pour corriger).
- **Ce que le professeur lit d'un quiz** : chaque copie et sa note, et la
  réussite question par question.
- ***Restauration*** : un écran de *Mur › Formulaires* qui range les
  formulaires de la direction sur la restauration (un avis sur les repas,
  une inscription) ; d'autres catégories viendront en écrans voisins.

**Relevé — l'épreuve de SurveyJS** (`lib/__tests__/formulaires-definition.test.ts`).
Posés : `survey-core` et `survey-react-ui` 3.2.6, aucune autre dépendance.
Vérification d'une définition (types admis, noms uniques, rien qui sorte),
définition sans ses bonnes réponses pour l'élève, correction au serveur
(choix, cases, vrai/faux, nombre à tolérance — propriété `tolerance`
ajoutée au type `text`), formules rendues par `enLigneAvecFormules`.

**Relevé — aucun appel extérieur.** Le seul code réseau des paquets est
`ChoicesRestful` (des choix chargés d'une adresse, `choicesByUrl`) : la
vérification le refuse, avec les redirections et les identifiants du
service SurveyJS.

**Contradiction — le poids.** `survey-core` pèse 459 Ko compressés
(1,99 Mo minifié), `survey-react-ui` 59 Ko : bien plus que prévu. Gardé :
il ne se charge qu'à l'ouverture d'un formulaire, puis reste en cache (comme
pdf.js), et il donne la validation, le minuteur, l'ordre aléatoire, le
droite-à-gauche et l'accessibilité qu'il faudrait sinon écrire.

**Relevé — le socle éprouvé sur la base, dans une transaction annulée.**
Un quiz en MP* : invisible en brouillon et hors de son public ; publié, il
arrive sans ses bonnes réponses ; une réponse est corrigée au serveur (une
clé étrangère au formulaire, écartée), la correction rendue « aussitôt » ;
une reprise de réponse la recorrige ; corriger la définition après des
réponses pose une version 2. Un sondage anonyme : la copie sans nom, une
seconde réponse refusée. Rien ne reste en base.

**Contradiction — la réussite d'une question ajoutée.** Elle comptait 0 %
sur les copies de la version d'avant, qui ne l'avaient pas reçue ; seules
les copies qui ont reçu la question comptent désormais.

**Relevé — SurveyJS hors du chargement commun.** `definition.ts` importe
`survey-core` : les types et lectures pures sont passés dans `questions.ts`,
que l'éditeur et l'écran importent ; la bibliothèque ne vient que par
`surface-surveyjs.tsx`, ouverte par `next/dynamic`.

**Relevé — le markdown des énoncés.** `enLigneAvecFormules` ne rend que les
formules ; les énoncés et les choix passent par `rendreMarkdown`
(markdown-it, KaTeX, le nettoyage de la plateforme), sans le paragraphe
englobant quand ils tiennent sur une ligne.

**Contradiction — l'heure côté navigateur.** Le premier écran formatait les
dates avec le fuseau du centre dans le navigateur ; la règle de la maison
est que le serveur rend l'heure murale, que l'écran affiche telle quelle :
les routes la posent désormais.

**Arbitrage — qui écrit un quiz.** La direction lit les quiz de tous (leurs
résultats) ; seuls leur auteur et l'administration les modifient.

**Arbitrage — la place des quiz au LMS.** Un onglet *Quiz* dans chaque cours
et chaque activité, à côté de *Publications* (et du *Cahier* pour la
direction) ; le professeur y écrit, l'élève y répond.

**Arbitrage — la suppression dans l'éditeur.** Retirer une question, ou un
choix déjà rempli, se confirme (règle de la maison) ; un choix vide part
sans question.

**Relevé — les notes de quiz sur la fiche**, éprouvées dans une transaction
annulée : un quiz corrigé « à la fermeture » se lit aussitôt par la classe,
par l'élève seulement après la fermeture.

## 18 nov. 2026

**Contradiction — « Public manquant », toutes les classes cochées** (Sadik).
Le public du Mur se lit comme celui des annonces : une classe ne compte que
si tous ses élèves sont cochés avec elle (`publicRetenu`). L'écran des
formulaires n'envoyait que les classes : toutes tombaient. Il envoie
désormais leurs élèves avec elles — vérifié : 0 classe retenue avant, 9
sur 9 après.

**Contradiction — un rechargement perdait le formulaire en cours** (Sadik).
L'éditeur ne gardait rien avant *Enregistrer*. L'écran de gestion garde
désormais son état (questions, réglages, public) sur l'appareil à chaque
changement, le rétablit au retour, l'oublie une fois enregistré.

**Chemin écarté — la grille à cocher.** Pour reproduire le formulaire Google
de la restauration (jours en lignes, repas en colonnes), une grille
(`matrixdropdown` à cases) a été écrite et éprouvée ; Sadik : « la mise en
forme n'est pas stricte, choix multiple convient ». Retirée avant d'être
commitée : un choix multiple par jour suffit.

**Relevé — les deux formulaires de la restauration** (Sadik, 18 nov.), posés
au nom de sisadmin@ et publiés : « Besoins de restauration du 19 au 21
novembre » (fermeture le 19 à 8 h) et « … du 23 au 28 novembre » (le 22 à
20 h) ; un choix multiple par jour (petit-déjeuner, déjeuner, dîner), non
obligatoire ; la consigne du formulaire Google en description ; public : les
élèves des neuf classes ; réponse nominative, modifiable jusqu'à la fermeture.
Nom, prénom et classe ne se demandent plus : la plateforme sait qui répond.
