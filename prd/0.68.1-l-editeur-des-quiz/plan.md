# 0.68.1 — L'éditeur des quiz

Suite directe de 0.68 (les formulaires). Intention : `draft.md` (Sadik,
18 nov. 2026). L'éditeur est **le nôtre** : 0.68 l'a écrit faute de
licence pour `survey-creator`. Il doit être solide, complet et soigné
dans le détail. Le travail se fait **par couches successives** : chacune
se livre, se recette au navigateur (bureau et téléphone), puis se montre
à Sadik avant la suivante.

## Ce qui est en place (état au 18 nov.)

- `components/formulaires/editeur-de-formulaire.tsx` : réglages, puis la
  liste des questions (type, obligatoire, monter, descendre, retirer,
  énoncé, choix, bonne réponse). Une rangée de boutons en bas de page pour
  ajouter une question, toujours à la fin.
- `components/formulaires/gestion.tsx` : onglets *Édition*, *Essayer*,
  *Résultats* ; brouillon local à chaque frappe (`lib/lms/brouillons`) ;
  boutons *Dupliquer*, *Enregistrer*, *Publier* au bas de la page.
- `components/formulaires/surface-surveyjs.tsx` : le rendu élève, par
  SurveyJS (thème *plain*, la couleur primaire et la police remplacées).
- `components/formulaires/essai.tsx` : l'essai du professeur, qui
  réutilise l'écran de l'élève (`Copie`) ; il corrige au navigateur.

## Diagnostic (recette du 18 nov., compte de recette, quiz jetable)

1. **Le changement de type efface les choix.** Il remplace la question par
   une question neuve du nouveau type (`nouvelle(type)`) en ne gardant que
   le nom et l'énoncé. Le cas reproduit : *Choix unique* → *Choix
   multiple*, et les choix sont vides ; on revient à *Choix unique*, ils
   restent vides. La bonne réponse, elle, survit, mais orpheline.
2. **Le battement de l'essai.** `Essai` reconstruit la définition à chaque
   rendu (`JSON.parse`), et `SurfaceSurveyJS` recrée le modèle SurveyJS
   dès que l'identité de la définition change, c'est-à-dire avec une copie
   vide. Le rendu vient d'en haut : `LmsApp` s'abonne au store
   d'authentification **entier** (`useAuthStore()` sans sélecteur), et le
   jeton se renouvelle toutes les 14 minutes environ. Chaque
   renouvellement efface la copie d'essai. Le remplissage par l'élève n'est
   pas touché (sa définition vient d'un état stable), mais il dépend de la
   même mécanique fragile.
3. **Pas d'insertion à une position donnée** : une question s'ajoute à la
   fin, puis se remonte flèche par flèche.
4. **Les actions sont au bas de la page** : sur un quiz de 24 questions,
   *Enregistrer* est à plusieurs écrans de ce qu'on modifie, et rien ne dit
   si des changements sont en attente.
5. **Le rendu élève** garde la mise en page du thème *plain* de SurveyJS :
   énoncés en gras de grande taille, astérisques rouges, pastilles et
   espacements étrangers aux écrans Bulwark ; il ne suit pas un changement
   de thème clair/sombre sans rechargement.

## Principes

- **La question est une donnée, l'éditeur en est la vue.** Toute
  transformation (changer de type, insérer, dupliquer, déplacer, retirer)
  est une fonction pure de `lib/formulaires/edition.ts`, testée seule.
  Les composants ne font qu'appeler ces fonctions.
- **Rien ne se perd par un geste réversible.** Ce qu'un changement de type
  ne peut porter se garde dans une **réserve de l'éditeur**, par question
  et par type, le temps de la session d'édition, et revient avec le type.
  La réserve ne s'enregistre jamais : la colonne `definition` porte ce que
  l'auteur a écrit pour le type choisi, rien d'autre (AGENTS.md, *Données
  et présentation*).
- **Le rendu ne recrée jamais une copie en cours.** Le modèle SurveyJS ne
  se reconstruit que si le contenu de la définition change, et il garde
  alors les réponses déjà données.
- **SurveyJS garde le rendu élève**, habillé à la charte. C'est la règle
  de délégation : la bibliothèque rend, nous écrivons l'intégration. Un
  rendu maison n'est envisagé que si l'habillage échoue (voir le journal).
- **L'écran ne commente pas** : barre d'outils, intitulés, `title` d'une
  ligne ; l'état (enregistré, modifications en attente) est une donnée.

## Couches

### Couche 1 — La solidité

1. **Le changement de type sans perte** : `changerDeType(q, type,
   reserve)`. Entre choix unique, choix multiple et classement, les choix
   passent tels quels ; la bonne réponse se convertit (une valeur ↔ une
   liste) quand le sens le permet. Le reste (une bonne réponse que le
   nouveau type ne peut porter, une tolérance, une échelle) va dans la
   réserve et revient avec son type.
2. **Le battement** : la définition de l'essai est stable (mémorisée sur
   son contenu) ; `SurfaceSurveyJS` ne recrée le modèle que sur un
   changement de contenu, et lui rend alors les réponses en cours ;
   `LmsApp` ne lit plus que les champs du store dont il a besoin.
3. **Les tests** : les fonctions d'édition, un aller-retour de type qui
   rend la question à l'identique, et un re-rendu de l'essai qui garde la
   copie.

### Couche 2 — L'éditeur

1. **Une barre d'outils fixe en haut** de la gestion : *Enregistrer*,
   *Publier* ou *Retirer*, *Dupliquer* ; *Annuler* et *Rétablir* ;
   l'état (*Enregistré* ou *Modifications non enregistrées*) ; le nombre
   de questions. Les onglets *Édition*, *Essayer* et *Résultats* y
   restent accessibles.
2. **Insérer avant, insérer après** sur chaque question, chacun avec le
   choix du type ; **Dupliquer la question**.
3. **Annuler et Rétablir**, sur l'historique des états de l'éditeur
   (questions et réglages), avec les raccourcis usuels.
4. **Quitter avec des modifications non enregistrées** demande
   confirmation.

### Couche 3 — Le rendu élève à la charte

1. Un thème SurveyJS écrit à partir des jetons de la plateforme : fond,
   surfaces, bordures, rayons, couleur primaire, typographie, tailles et
   espacements des écrans Bulwark ; clair et sombre, qui suivent un
   changement de thème en direct.
2. Énoncés en poids normal, numéro discret, marque d'obligation sobre,
   choix aux dimensions des contrôles Bulwark, mesure de lecture de
   72 caractères.
3. Recette visuelle, bureau et téléphone, clair et sombre, comparée aux
   écrans Bulwark.

### Couche 4 — Les finitions

Ce que les couches précédentes auront fait apparaître, et ce que Sadik
demandera après les avoir vues. Chaque ajout s'écrit ici, en amendement.

## Ce qu'on ne fait pas

- Pas de `survey-creator` (licence commerciale, décision de 0.68).
- Pas de nouveaux types de question dans ce chantier.
- Pas de collaboration en temps réel sur un même quiz.

## Documentation

- Ce plan porte les couches et leurs **amendements**, datés, à la suite.
- Le journal porte les Questions, les Contradictions et les chemins
  écartés, en ajout seul.
- Chaque commit de couche porte `Chantier: 0.68.1` et son lot.

## Amendements

### 18 nov. 2026 — couche 1 livrée

- `lib/formulaires/edition.ts` : `changerDeType` et la réserve (9 cas
  testés : allers-retours entre tous les types, choix modifiés sous un
  autre type à choix, détour par un type sans choix, bonne réponse dont le
  choix a disparu, plusieurs bonnes vers un choix unique, tolérance, vrai/faux
  à *Faux*, deux questions qui ne mêlent pas leurs réserves). La réserve
  suit le brouillon de l'appareil, jamais le serveur.
- `SurfaceSurveyJS` suit le *contenu* de la définition (son JSON), plus son
  identité ; s'il se recrée, il reprend les réponses en cours ; les macros
  du préambule se relisent par une référence (`locStrsChanged`), sans
  recréer le modèle. Trois tests, qui échouent tous sur la version
  d'avant.
- `LmsApp` lit le store d'authentification et celui du courrier champ par
  champ.
- Recette au navigateur : l'aller-retour *Choix unique → Choix multiple →
  Vrai/faux → Réponse courte → Choix unique* rend la question à l'identique ;
  une copie d'essai tenue ouverte 16 minutes, au-delà d'un renouvellement
  du jeton, garde ses réponses.

### 18 nov. 2026 — couche 2 : l'éditeur

Livrée avec la couche 1 : les deux répondent aux quatre premiers points du
draft, et la barre d'outils porte *Annuler*, qui suppose l'état unique
de la couche 1.

- **Un état unique et son historique** (`historiqueNeuf`, `poser`,
  `annuler`, `retablir`) : questions, réglages, réserve et public. Un
  geste fait un pas ; la frappe continue dans un même champ (même clé, à
  moins d'une seconde) s'y regroupe ; 200 pas au plus.
- **L'état d'enregistrement** est une donnée : l'empreinte de ce qui a été
  écrit au serveur, comparée à l'état présent (*Enregistré* ou *Non
  enregistré*). La réserve n'entre pas dans l'empreinte.
- **La barre fixe** en haut de la gestion : les vues (*Édition*, *Essayer*,
  *Résultats*), l'état, *Annuler*, *Rétablir*, *Ajouter une question*,
  *Dupliquer*, *Retirer*, *Enregistrer*, *Publier*. *Enregistrer* est
  inactif quand rien n'attend.
- **Les raccourcis** : Ctrl+S enregistre ; Ctrl+Z, Ctrl+Maj+Z et Ctrl+Y
  annulent et rétablissent hors d'un champ de saisie. Dans un champ,
  ils restent ceux du navigateur, sur le texte.
- **Sur chaque question** : *Insérer une question avant*, *Insérer une
  question après* (chacun avec le choix du type), *Dupliquer la question*,
  *Monter*, *Descendre*, *Retirer*. La question insérée ou dupliquée vient
  sous les yeux, son énoncé prêt à la frappe. Un nom neuf ne reprend
  jamais un nom pris.
- **Quitter** : le retour à la liste se confirme quand des modifications
  attendent (elles restent dans le brouillon de l'appareil) ; fermer ou
  recharger la page, le navigateur le demande.
- Tests : 8 de plus sur les fonctions pures (insérer, nom neuf, dupliquer
  sans partager les choix, déplacer aux bords, retirer, historique pas à
  pas, regroupement de la frappe, profondeur), 4 sur l'éditeur monté.
- **Au téléphone**, la barre prenait trois rangées (109 px sous l'en-tête) :
  *Dupliquer* et *Enregistrer* y passent en icônes (libellé en `title`
  et pour les lecteurs d'écran), l'état en pastille. Deux rangées, 73 px.
- Recette au navigateur, bureau (1366 × 900) et téléphone (iPhone 13) :
  la barre reste en haut après défilement ; une question insérée après la
  13ᵉ arrive 14ᵉ, au type choisi, son énoncé reçoit la frappe ; l'état
  passe à *Non enregistré* ; deux *Annuler* défont la frappe puis
  l'insertion, et l'état revient à *Enregistré* ; *Rétablir* la remet ;
  le retour à la liste demande confirmation ; aucune erreur JS.

### 18 nov. 2026 — amendement de Sadik : l'écran des quiz, le markdown

> « Quiz semble parasiter Publication (il n'est pas concerné par le bouton
> Publier par exemple). De toute façon il mérite bien son propre écran dans
> Mes cours, on pourrait ainsi exploiter les onglets de premier niveau pour
> ses propres vues. »
> « description et prérequis passent par la chaine de rendu markdown »

- **L'écran *Quiz*** (`/lms/quiz`, `components/lms/lms-quiz.tsx`), sur le
  modèle du cahier de textes (0.25.2) : un cours ou une activité à la fois,
  choisi en tête, le dernier choisi retrouvé. Son entrée :
  - le professeur : dans *Mes cours*, après ses cours ;
  - l'élève : à la fin de la section de sa classe ;
  - la direction : dans *Cours*, entre *Publications* et *Cahiers de texte*.

  Le choix vit dans l'adresse (`?pour=classe|matière`, ou
  `?pour=activite:id`), avec le quiz ouvert (`&formulaire=`). On peut y
  choisir les cours de l'année et les activités vivantes.
- **L'onglet *Quiz* quitte l'écran d'un cours ou d'une activité.** Une
  ancienne adresse `?vue=quiz` (et son `formulaire`) mène au nouvel écran.
  La direction garde *Publications* et *Cahier* sur un cours ; sans le
  cahier, la rangée d'onglets disparaît.
- **Les onglets de premier niveau** : un quiz ouvert prend l'écran, et ses
  vues (*Édition*, *Essayer*, *Résultats*) y sont des onglets soulignés,
  posés sur le bord de la barre fixe. Au téléphone, les gestes passent
  au-dessus et les onglets restent sur le bord.
- **Description et Prérequis par la chaîne des documents**
  (`TexteMarkdown` : `rendreMarkdown`, macros du préambule, encadrés
  intégrés, `.md-rendu`). Sur l'accueil, en blocs. Sur la carte, en
  version compacte (`.md-compact`, deux lignes). Dans l'éditeur, un aperçu
  dès que le texte porte du balisage. La carte devient un « lien étiré » :
  un bouton ne peut contenir les blocs du markdown.
- **Une conséquence sur les données** : en markdown, un simple retour à
  la ligne ne sépare plus. Les prérequis du quiz EVN (trois lignes) sont
  réécrits en liste.

- Recette au navigateur (chemin de la direction, bureau et téléphone) :
  l'ancienne adresse `?vue=quiz&formulaire=…` mène à
  `/lms/quiz?pour=c1|mathematiques&formulaire=…` ; les onglets sont
  *Édition | Essayer | Résultats*, sans le *Publier* des publications ;
  l'accueil rend une liste à puces, le gras et les formules ; la carte, en
  compact, coupe à deux lignes ; un clic sur sa description ouvre le quiz.
  L'entrée *Quiz* prenait l'icône des activités : elle a la sienne.

### 18 nov. 2026 — second amendement de Sadik : la section *Quiz*, une question par écran

> « Finalement Quiz a besoin d'une section à part dans LMS, les écrans
> deviennent ceux des matières (MP2 Maths comme dans de Mes Cours par
> exemple). »
> « Pour les quiz vus par les élèves, les questions défilent écran par
> écran avec un pager pour plus de lisibilité et une meilleure
> concentration des élèves. Les formulaires du mur peuvent garder leur
> présentation actuelle. »

Il remplace l'entrée unique de l'amendement précédent.

- **La section *Quiz*** (`sectionDesQuiz`, pure et testée), après les
  cours de l'année et avant les années passées :
  - le professeur : ses cours de l'année (« MP2 · Maths », la matière en
    monogramme comme dans *Mes cours*), puis ses activités vivantes ;
  - l'élève : les matières de sa classe, comme dans sa section, puis ses
    activités vivantes.

  Chaque entrée est l'écran des quiz de ce cours ou de cette activité :
  `/lms/quiz/cours/<classe>/<matière>`, `/lms/quiz/activite/<id>`.
- **La direction** voit tous les cours du centre : une entrée par cours
  ferait une section de plusieurs dizaines de lignes. Elle garde l'écran à
  sélecteur (`/lms/quiz`), dans *Cours*. Ce choix est à confirmer par
  Sadik (journal).
- **Les adresses d'avant** : `?vue=quiz` sur un cours ou une activité mène
  à l'écran de ce cours (à celui de la direction pour elle) ; `/lms/quiz?pour=…`
  hors de la direction aussi. Le quiz ouvert suit.
- **Une question par écran**, pour les quiz seulement, par les moyens de
  SurveyJS (règle de délégation). La définition est présentée en une page
  par question à l'affichage (`enPagesDUneQuestion`), sans toucher à ce
  qui est gardé et corrigé. La barre de progression numérotée sert de pager
  (`progressBarType: "pages"`, `progressBarShowPageNumbers`), avec
  *Précédent* et *Suivant* au pied. Toute la copie est vérifiée à l'envoi
  (`checkErrorsMode: "onComplete"`), qui ramène à la première question en
  défaut. Une copie rendue se relit sur une seule page. Si le modèle se
  recrée, il reprend la question où l'on en était. Les formulaires du Mur
  gardent la page unique. L'essai du professeur suit l'élève.

- Recette au navigateur (chemin de la direction, bureau et téléphone) :
  l'ancienne adresse `?vue=quiz` mène à `/lms/quiz?pour=…`. Dans
  *Essayer*, une seule question à l'écran, un pager de 19 numéros.
  *Suivant* mène à la 2, un clic sur 5 mène à la 5, *Précédent* à la 4.
  Un envoi incomplet depuis la dernière ramène à la 2, la première sans
  réponse, avec ses messages. Aucune erreur JS. Les entrées du professeur
  et de l'élève ne se recettent pas avec le compte de recette (sans cours) :
  elles sont tenues par les tests de `sectionDesQuiz`.
- Relevé pour la couche 3 : le pager garde l'habillage de SurveyJS et se
  coupe au bord (9 numéros visibles au bureau, 3 au téléphone, le reste
  par défilement) ; énoncés en gras de grande taille.

### 18 nov. 2026 — couche 3 commencée : le pied du quiz

Sadik, capture d'un téléphone en sombre : « Trop encombré. Des boutons plus
discrets STP. » *Précédent* et *Suivant* prenaient chacun toute la largeur,
l'un sous l'autre, plus hauts que la question.

- Une feuille à nous, `components/formulaires/surface.css`, sous
  `.az-surface`, par les classes stables de SurveyJS
  (`.sd-body__navigation`, `.sd-navigation__prev-btn`, `__next-btn`,
  `__complete-btn`, et le libellé `.sd-action__title`, qui gardait sa
  propre police).
- Le pied sur une ligne : *Précédent* en texte atténué avec son chevron, à
  gauche ; *Suivant* petit, à bordure fine, avec son chevron, à droite ;
  *Envoyer* seul plein, à la couleur primaire. Chevrons inversés en
  écriture de droite à gauche.
- Recette au navigateur : téléphone en sombre et bureau en clair, les deux
  boutons sur une ligne, 34 px de haut (contre deux blocs pleine largeur).

### 18 nov. 2026 — rien ne se tronque dans le corps d'une question

Sadik, deux captures au téléphone : « Interdire de tronquer une ligne dans
le corps d'une question. » Les choix « M ↦ χ_M » et « |||A|||₂ ⩽ ‖A‖₂ »
s'affichaient « M ↦ … » et « |||A|||₂ ⩽ … ».

- Cause : SurveyJS enferme le libellé d'un choix dans `.sv-string-viewer`
  (`overflow: hidden`, `text-overflow: ellipsis`) sous un parent en
  `white-space: nowrap`. L'indice d'une formule KaTeX dépasse sa boîte de
  quelques pixels, et le libellé se coupait.
- `surface.css` : dans `.sd-question`, libellés, titres et descriptions
  reviennent à la ligne et ne masquent plus rien ; KaTeX coupe une formule
  en ligne après une relation ; une formule centrée trop large défile.
- Recette au téléphone (iPhone 13, sombre ; 320 px de large) sur les 19
  questions du quiz EVN, dans *Essayer* : aucun texte masqué, aucune page
  plus large que l'écran ; les deux choix des captures sont entiers. La
  seule ellipse qui reste est celle de la case de saisie d'une réponse
  numérique, qui n'est pas du texte de la question.

### 18 nov. 2026 — les marges latérales au téléphone

Sadik : « Optimiser les espaces latéraux pourrait aider à atténuer le
problème aussi (comme pour les callouts sur mobile). »

- Mesure (iPhone 13, 390 px) : le texte d'une question commençait à
  32 px de chaque bord, soit la gouttière de la page (16 px) plus la
  marge intérieure de SurveyJS (`.sd-page__content`, 16 px).
- Sous 40rem, comme les encadrés (`.md-rendu .callout`), la marge
  intérieure tombe à 0,5rem (pied compris). La gouttière de la page (16 px)
  reste la règle de la plateforme. Le texte part à 24 px ; la ligne gagne
  16 px, et « Cocher les applications continues » tient sur une ligne.

### 18 nov. 2026 — l'éditeur au téléphone, le numéro en pastille

Sadik : « L'interface d'édition manque toujours d'ergonomie. Sur mobile
elle est pratiquement inutilisable. Les zones de saisies sont trop serrées
et l'affichage de l'aperçu sur la même ligne que le code markdown n'aide
pas. » Ses suggestions, et le numéro côté élève (« plus stylisés et en
caractères plus grands »).

- **Plein écran** au téléphone, comme l'éditeur markdown : un bouton de
  la barre (agrandir, fermer), Échap pour sortir. La gestion couvre tout
  l'écran (`fixed inset-0 z-50`), la page dessous ne défile plus.
- **L'énoncé** : deux lignes au bureau, quatre au téléphone.
- **Un choix** : la ligne simple au bureau ; au téléphone, une zone qui
  grandit avec son texte, deux lignes au moins. Entrée n'y ajoute pas de
  retour : un choix tient sur une ligne.
- **L'aperçu** d'un énoncé et d'un choix sur sa ligne propre, sous le
  champ, au bureau comme au téléphone, dès que le texte porte du balisage
  (la règle de la description).
- **Le numéro d'une question de quiz** (`.az-quiz`) : une pastille de
  36 px en tête du titre, chiffre en gras à 17 px, sans point, à la teinte
  primaire de la plateforme. L'espace que SurveyJS pose après le numéro est
  masqué. Les formulaires du Mur gardent le leur.
- Recette au navigateur, quiz jetable :
  - téléphone en sombre : le plein écran couvre 664 px sur 664, Échap le
    referme ; énoncé sur quatre lignes ; choix de trois lignes entiers ;
    aperçus sous les champs ; pastille collée au titre ;
  - bureau en clair : énoncé sur deux lignes, choix sur une, aperçus
    dessous ; pastille bleue.

### Reste à faire

- Couche 3 : le rendu élève à la charte, pager compris.
