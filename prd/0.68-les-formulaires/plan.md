# 0.68 — Les formulaires

Sadik, 17 nov. 2026 : « Il est temps de poser l'infrastructure pour les
forms : que ce soit pour sondages ou pour quiz pédagogiques. » Le plan 0.20
avait réservé les quiz à « un objet à lui, chantier à part ».

## Décisions de Sadik (17 nov.)

- **Les sondages** gagnent leur section au **Mur**, sous le titre
  **Formulaires** — plusieurs écrans à venir ; le premier : **Restauration**.
- **Les quiz** (QCM, à valeur pédagogique) vivent au **LMS**.
- **Les formules** : markdown-it et KaTeX, déjà au dépôt, sont essentiels —
  énoncés et réponses se rendent comme le reste de la plateforme.
- **Les notes des quiz** sont recueillies dans le SIS, **hors des
  bulletins**, comme les simulations (0.33) : ni moyennes, ni bulletin.

## Le modèle proposé

Un sondage et un quiz sont un même objet : des questions, un public, une
fenêtre d'ouverture, des réponses. Ce qui diffère : la correction, et ce qui
se montre après.

- `formulaires` : nature (`sondage`, `quiz`), auteur, définition (JSON
  versionné), public (classes, activités, personnes — ceux du LMS et du Mur),
  ouverture et fermeture, anonymat, réponse modifiable, quand la correction
  se montre.
- `formulaires_reponses` : une réponse par répondant, avec la version de la
  définition qu'elle a reçue ; pour un quiz, son score.

## La brique proposée : SurveyJS (`survey-core`, `survey-react-ui`)

MIT, 3.2.6 (17 nov. 2026), ~450 k téléchargements par semaine : rendu,
validation, mode quiz (bonnes réponses, score), minuteur, logique
conditionnelle, ordre aléatoire, langues fr/en/ar. **Son éditeur
(`survey-creator`) est sous licence commerciale : l'éditeur sera le nôtre**,
réduit aux types utiles (choix unique ou multiple, vrai/faux, numérique à
tolérance, texte, échelle, classement), écrivant le JSON de SurveyJS. Les
formules passent par son point de rendu du texte (markdown-it + KaTeX).
**La correction se fait au serveur**, par `survey-core` en Node : le
navigateur de l'élève ne reçoit pas les bonnes réponses avant la fermeture.

À éprouver avant adoption (comme `write-excel-file`, 0.04.11) : le poids
dans le navigateur (76 Mo décompressés, thèmes et langues compris), aucun
appel extérieur, l'habillage aux couleurs de la plateforme, le téléphone.

## Lots (à préciser)

1. L'épreuve de SurveyJS — après l'accord sur la dépendance.
2. Le socle : tables, droits, publics, version de la définition, correction
   au serveur.
3. L'éditeur (types utiles, formules).
4. Les sondages : *Mur › Formulaires › Restauration*.
5. Les quiz : au LMS ; les notes recueillies au SIS, hors bulletins ;
   l'export des résultats (0.04.11), les rappels dans *Mes tâches*.

## Livré (17 nov. 2026)

1. L'épreuve de SurveyJS (`lib/__tests__/formulaires-definition.test.ts`).
2. Le socle : migration 0186, `lib/formulaires/` (définition, questions,
   en base, accès, routes, export, rendu), `/api/formulaires`.
3. L'éditeur, le remplissage (SurveyJS chargé à la demande), la gestion
   (édition, publication, retrait, résultats, export).
4. *Mur › Formulaires › Restauration* — la direction écrit, son public répond.
5. L'onglet *Quiz* de chaque cours et activité du LMS ; les notes sur la
   fiche (*Ma fiche*, *Relevés de l'écrit › Par élève*), à part des
   moyennes et des bulletins.

Ce qui viendra si l'usage le demande : d'autres écrans de *Formulaires*
(une catégorie de plus suffit : `CATEGORIES_DU_MUR`), les rappels dans
*Mes tâches*, l'annonce d'un formulaire au Flux, des types de question de
plus (images, matrices).

## Ajouté le 17 nov. 2026

- **Dupliquer** (gestion d'un formulaire enregistré) : la copie naît en
  brouillon, même public et mêmes questions, ouverture et fermeture une
  semaine plus tard ; elle s'ouvre pour qu'on corrige les jours. Réponse à
  « un même formulaire doit être publié chaque semaine » (Restauration).

## Ajouté le 18 nov. 2026

- **Un choix qui porte une barre se garde entier** : SurveyJS lisait
  `valeur|texte` dans un choix et coupait un module ou une norme ; son
  séparateur est remplacé par un caractère de contrôle (serveur et
  navigateur).
- **L'accueil d'un quiz** (Sadik) : *Description* et *Prérequis*, deux
  textes de l'auteur (migration 0188, colonnes `description` et
  `prerequis`), écrits dans l'éditeur d'un quiz. Avant la première
  question, l'élève lit les deux et *Commence* ; ils figurent aussi sur la
  carte du quiz, en deux lignes au plus. Sans copie ni correction
  seulement : un quiz rendu s'ouvre sur sa correction.
- **Essayer** (Sadik : « le voir et l'effectuer comme le ferait un élève »)
  : un onglet de la gestion, entre *Édition* et *Résultats*. L'écran de
  l'élève (accueil, questions, correction) sur l'état en cours de
  l'éditeur, enregistré ou non. La copie d'essai ne part pas au serveur :
  ni gardée, ni comptée ; la correction se fait au navigateur, par la même
  `corriger` qu'au serveur, aussitôt quel que soit le réglage.

## Ajouté le 19 nov. 2026 (Sadik)

> « Dupliquer n'est pas très adapté parce qu'il demande ensuite de réécrire
> toutes les dates. Le remplacer par un bouton qui crée le formulaire pour
> une semaine donnée (ou pour une période). »
> « dans le xlsx exporté, j'aimerais que chaque cellule qui identifie un
> jour donné soit la fusion de trois cellules et qu'ensuite les
> sous-colonnes portent individuellement 'Petit-déjeuner', 'Déjeuner' ou
> 'Dîner'. »

- **Nouvelle période** remplace *Dupliquer* pour les formulaires du Mur
  (les quiz le gardent). Le formulaire ouvert sert de modèle : son public,
  ses réglages, ses repas (sa première question à cases). On choisit *Du*,
  *Au* et les jours de la semaine. Le reste se calcule
  (`lib/formulaires/periode.ts`, pur, testé) :
  - une question par jour, nommée en toutes lettres (« Lundi 30 novembre ») ;
  - le titre (« Réservations du 30 novembre au 5 décembre ») ;
  - l'ouverture et la fermeture, décalées du nombre de jours qui sépare le
    premier jour de la période de celui du modèle (relu dans l'énoncé de sa
    première question, l'année la plus proche de ses heures).

  La semaine qui suit le modèle est proposée. La copie naît en brouillon et
  s'ouvre.
- **L'export** : au Mur, une question à cases s'éclate en ses choix. Son
  titre est fusionné au-dessus, une sous-colonne par choix, un 1 par choix
  coché, une ligne *Total* au pied. *Répondant* se fusionne sur les deux
  lignes d'en-tête. Les quiz gardent une colonne par question. Vérifié sur
  le formulaire du 23 au 28 novembre (36 copies) : fusions B1:D1… Q1:S1,
  totaux par repas.

## Ajouté le 19 nov. 2026 (Sadik) — le classeur, suite

> « Finalement les booleans ne sont pas plus lisibles que ta solution
> initiale (1 pour vrai, rien pour faux). On revient à la forme
> précédente, par contre sur la ligne des totaux on place une formule
> SOMME au lieu d'un nombre statique. Les feuilles s'appellent 'Détails' et
> 'Résumé'. Sur Résumé les valeurs doivent être dynamiques dans le cas où
> une modification manuelle est effectuée dans 'Détails'. »

- *Détails* : un 1 par choix coché, rien sinon ; au pied, `=SUM(…)` par
  colonne.
- *Résumé* (formulaires du Mur) : une ligne par question, une colonne par
  choix. Chaque case renvoie au total de *Détails* (`='Détails'!B39`) ;
  une question sans cases compte ses réponses (`=COUNTA(…)`). Les quiz
  gardent leur résumé et leur feuille *Points*, sous les mêmes noms
  *Détails* et *Résumé*.
- Deux pièges de la bibliothèque (write-excel-file 4.1.1) :
  - une formule s'écrit **sans** « = » dans le XML (sa documentation
    montre « =AVERAGE(…) », qu'elle recopie tel quel : `<f>=SUM…</f>`,
    qu'Excel répare) ;
  - elle écrit les formules sans leur résultat : un aperçu (messagerie,
    visionneuse) montrerait des cases vides. `figerLesValeurs` glisse dans
    le XML le résultat connu de l'export (`<v>`) et pose
    `<calcPr fullCalcOnLoad="1"/>` : juste partout, recalculé à
    l'ouverture.
- Vérifié sur le classeur du 23 au 28 novembre (formules, valeurs en
  cache, recalcul demandé). Le recalcul effectif après une retouche n'a pas
  été éprouvé par un tableur : la machine n'en a pas (OnlyOffice `x2t`
  convertit sans calculer).
