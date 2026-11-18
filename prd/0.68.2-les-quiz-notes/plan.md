# 0.68.2 — Les quiz notés, et leur place

Suite de 0.68 (les formulaires) et de 0.68.1 (l'éditeur des quiz).
Intention : `draft.md` (Sadik, 18 nov. 2026).

## Ce qui est en place

- La correction se fait au serveur (`corriger`) : une question est juste
  ou non ; la note sur 20 est la part des questions justes. Un choix
  multiple n'est juste que si tous ses choix le sont (SurveyJS compare les
  listes entières, sans l'ordre) : la règle de Sadik est déjà celle-là.
- `formulaires_reponses` garde la note, le nombre de bonnes et le total.
- L'élève ne lit sa note qu'avec la correction, selon le réglage
  *Correction* (aussitôt, à la fermeture, jamais), sur la carte, dans la
  copie et sur sa fiche.
- La section *Quiz* de la barre (0.68.1) offre tous les cours de l'année
  et toutes les activités vivantes.

## Lots

### 1. La notation

- **Les points d'une question** (`points`, propriété de la question dans la
  définition) : 1 par défaut ; un nombre positif, demi-points compris,
  saisi dans l'éditeur sur chaque question corrigeable. Le barème (leur
  somme) se lit dans les réglages du quiz.
- **La note** : la somme des points des questions justes, sur le barème,
  ramenée sur 20. Tout ou rien par question — un choix multiple
  partiellement juste ne rapporte rien.
- **L'élève voit sa note globale dès qu'il a rendu sa copie** (« une fois
  le quiz terminé »), quel que soit le réglage *Correction*, qui ne
  gouverne plus que le détail question par question. Sur la copie, la
  carte, la fiche.
- **Le rapport** (*Résultats*, et son classeur) garde pour chaque copie
  les points obtenus, le barème, la note sur 20, et les points question
  par question. Migration : `points`, `bareme`, `detail` sur
  `formulaires_reponses` ; les copies déjà rendues sont recorrigées par la
  migration de données (aucune à ce jour).

### 2. Le support des quiz, par activité

- Une case *Support des quiz* dans la modale de création et d'édition
  d'une activité, à côté de *Séances en présentiel* (`cohortes.quiz`).
- Sans elle, l'activité n'a pas d'entrée dans la section *Quiz*, et le
  serveur refuse d'y écrire un quiz.
- Les activités qui portent déjà un quiz sont cochées par la migration
  (aucune à ce jour).

### 3. Les quiz d'un cours, ouverts par son professeur

- *Paramètres › LMS* : la liste de ses cours de l'année, une case *Quiz*
  par cours. Cochée, le cours entre dans la section *Quiz*, pour lui et
  pour les élèves de la classe.
- Une table à elle (`lms_quiz_cours` : année, classe, matière, ouverte
  par, le) : un cours n'est pas une ligne en base, il naît des
  enseignements. Un professeur ne coche que ce qu'il enseigne.
- Sans elle, le serveur refuse d'écrire un quiz pour le cours.
- Les cours qui portent déjà un quiz sont ouverts par la migration : MP2 ·
  Maths, le quiz EVN.
- La direction ne lit, dans son écran à sélecteur, que les cours et
  activités ouverts aux quiz.

### 4. La place de la section

- La section *Quiz* descend, juste au-dessus d'*Éditeurs*.

## Ce qu'on ne fait pas

- Pas de points négatifs ni de crédit partiel (tout ou rien, Sadik).
- Pas de note dans les moyennes ni les bulletins (décision de 0.68).

## Amendements

### 18 nov. 2026 — les quatre lots livrés

- **Lot 1** : `pointsDe` (questions.ts) ; `corriger` rend `points`,
  `bareme`, `pointsParQuestion` ; migration 0189 (`points`, `bareme`,
  `detail` sur `formulaires_reponses`). La copie, la carte et la fiche
  montrent la note dès la copie rendue (« 13,33/20 · 8 / 12 pts »). Le
  détail par question suit toujours *Correction*. Les *Résultats* ont une
  colonne *Points* ; le classeur a une feuille *Points* (une colonne par
  question notée, son barème en titre, puis points, barème, note). Une
  copie sans détail gardé est recorrigée à la lecture. Dans l'éditeur, le
  champ *Points* de chaque question corrigeable accepte la virgule (un
  champ numérique la refuse) ; vide, 1. Le barème se lit dans les
  réglages.
- **Lot 2** : `cohortes.quiz` (migration 0190), la case *Support des quiz*
  à côté de *Séances en présentiel*.
- **Lot 3** : `lms_quiz_cours` (migration 0190) ; `/api/lms/quiz-cours`
  (GET, PUT, ses seuls cours de l'année) ; *Paramètres › LMS › Quiz*. La
  barre (`quizCours`, `cohortes[].quiz`) et l'écran de la direction ne
  montrent que ce qui est ouvert. Écrire un quiz ailleurs : refus 409
  `quiz_fermes`. Les quiz d'un cours refermé restent en base.
- **Lot 4** : la section *Quiz* juste au-dessus d'*Éditeurs*.
- **Les nombres à la française** : la note, les points et le barème passent
  par le format de la langue (`{n, number}`, `useFormatter`) — « 22,5 »,
  « 7,11 », non « 22.5 ».
- Recette au navigateur (chemin de la direction, bureau) : le sélecteur ne
  garde que MP2 · Maths, le seul cours ouvert ; 4,5 points sur la
  première question portent le barème de 19 à 22,5 ; un essai complet,
  correction réglée *à la fermeture*, montre aussitôt « 7,11/20 · 8 /
  22,5 pts » (8 points sur 22,5) ; la modale d'une nouvelle activité porte
  *Séances en présentiel* et *Support des quiz*. Aucune erreur JS.
  Ne se recettent pas avec le compte de recette, qui n'a ni fiche ni cours :
  *Paramètres › LMS › Quiz*, et la section *Quiz* du professeur et de
  l'élève à sa nouvelle place (tenues par les tests de la barre).

### 18 nov. 2026 — amendement de Sadik : la direction suit la règle commune

> « la question ouverte est résolue par la proposition Paramètres/LMS : la
> rubrique du cours s'ajoute à Quiz si le prof l'active dans ses
> paramètres »

- La direction a la section *Quiz*, comme tous : une entrée par cours
  ouvert par son professeur (« MP2 · Maths »), puis les activités qui
  portent la case. L'entrée *Quiz* à sélecteur quitte la section *Cours*.
- `/lms/quiz` et `?vue=quiz` (adresses d'avant) mènent, pour tous, à
  l'écran du cours ou de l'activité.
- Recette au navigateur (direction) : la section *Quiz* se tient entre
  *Activités* et *Éditeurs*, avec MP2 · Maths et l'activité « Novembre -
  MP Groupe GA3 », ouverte aux quiz par la direction le 18 nov. à 12 h 42 ;
  `/lms/quiz`, `/lms/quiz?pour=…` et `?vue=quiz` mènent à
  `/lms/quiz/cours/c1/mathematiques`. Aucune erreur JS.

### 18 nov. 2026 — amendement de Sadik : seul l'auteur écrit un quiz

> « Seul le créateur d'un quiz dans LMS peut l'éditer ou le retirer. La
> direction peut voir seulement, comme tout contenu du LMS. Elle peut
> essayer et voir les résultats. »

- `gereLeFormulaire` : un quiz du LMS ne s'écrit, ne se publie et ne se
  retire que par son auteur ; l'administration n'y écrit plus. La
  direction (`consulter_tout`) et l'administration le lisent : sa
  définition, l'essai, les résultats et leur classeur. Le Mur ne change
  pas (auteur, `tenir_le_mur`, administration). Testé.
- La lecture d'un formulaire dit `ecrire`. Sans ce droit, l'éditeur est en
  lecture (`fieldset` désactivé, ni gestes de structure ni ajout), la
  barre ne garde que les vues (*Édition*, *Essayer*, *Résultats*) et la
  mention *Lecture seule* ; ni raccourci, ni brouillon de l'appareil.
- Recette au navigateur (direction, quiz jetable d'un autre auteur) : la
  barre ne montre que *Édition | Essayer | Résultats* et *Lecture seule* ;
  l'éditeur est figé, sans gestes de structure ; l'essai s'ouvre
  (*Commencer*) ; les résultats se lisent (0/29) ; un `PATCH` de retrait
  envoyé de la page est refusé (404) et le quiz reste en place.
