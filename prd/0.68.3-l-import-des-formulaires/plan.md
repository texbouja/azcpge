# 0.68.3 — L'import des formulaires

Suite de 0.68 (les formulaires), 0.68.1 (l'éditeur) et 0.68.2 (les quiz
notés). Intention : `draft.md` (Sadik, 19 nov. 2026).

## Ce qu'on veut

Importer un ou plusieurs formulaires depuis un fichier ou une archive,
depuis l'écran ; le fichier peut être produit par un modèle d'IA, qui suit
un guide décrivant le format.

## Le format `azcpge.formulaire`, version 1

Un format à nous, en JSON, aux clés françaises, indépendant de SurveyJS :
un modèle le suit sans connaître la machinerie ; la plateforme le traduit
en définition SurveyJS, et pourrait changer de bibliothèque sans changer
de format.

- **Un fichier** : un formulaire (`{ "format", "version", "nature",
  "titre", … , "questions": [ … ] }`), ou plusieurs (`{ "format",
  "version", "formulaires": [ … ] }`).
- **Une archive** `.zip` : des fichiers `.json` ; le reste est ignoré.
- **Les questions** : `choix_unique`, `choix_multiple`, `vrai_faux`,
  `nombre`, `texte_court`, `texte_long`, `echelle`, `classement` — les
  types de l'éditeur ; `enonce`, `choix`, `reponse`, `points`,
  `tolerance`, `obligatoire`, `min`, `max`. Markdown et `$…$` partout.
- **Les réglages** : `correction`, `modifiable`, `anonyme` (un sondage),
  `ouvre_le`, `ferme_le` (heures murales du centre), `description`,
  `prerequis` (un quiz).

## La règle

`lib/formulaires/import.ts`, pure, partagée par l'aperçu de l'écran et le
serveur, qui seul fait foi. Une erreur se dit avec son chemin
(`questions[3].reponse : « C » n'est pas parmi les choix`), pour qu'un
modèle se corrige. Bornes : 50 formulaires par import, 200 questions par
formulaire, 2 Mo par fichier.

## Où l'on importe

Dans l'écran où l'on est, comme *Nouveau* : un quiz dans un cours ou une
activité ouverts aux quiz (0.68.2), qu'on y écrit (même droit que créer) ;
un sondage dans une catégorie du Mur, qu'on tient, avec le public du
dernier formulaire de la catégorie (refus s'il n'y en a pas). Un fichier
d'une autre nature est refusé avec son message. **Tout naît en
brouillon** : on relit, puis on publie.

## Le guide pour les modèles

Un texte (`lib/formulaires/guide-import.ts`), servi par l'écran d'import :
le lire, le copier, le télécharger (`.md`). Il dit le format, les règles,
la syntaxe des formules, des exemples complets (un quiz, une semaine de
restauration), et la manière de rendre le résultat (un fichier `.json`).
**Un test fait passer chacun de ses exemples dans l'importeur** : le guide
ne peut pas dériver de la règle.

## Lots

1. Le format et la règle (`import.ts`), testés.
2. La route `POST /api/formulaires/import`.
3. L'écran : *Importer* à côté de *Nouveau*, l'aperçu (formulaires
   trouvés, erreurs), l'import des valides.
4. Le guide, servi par l'écran, éprouvé par le test des exemples.

## Ce qu'on ne fait pas

- Pas d'images dans les questions (l'éditeur n'en a pas).
- Pas d'export au même format pour l'instant (à proposer si l'aller-retour
  sert).

## Amendements

### 19 nov. 2026 — livré

- **Lot 1** : `lib/formulaires/import.ts` (format, règle, traduction en
  SurveyJS). Stricte : une clé inconnue est une erreur. Une erreur dit son
  chemin. Les noms manquants se donnent (q1, q2…, sans reprendre un nom
  pris). Un vrai/faux porte « Vrai » et « Faux ». Une question est
  obligatoire par défaut dans un quiz. 7 tests, dont la correction d'un
  quiz importé par la même fonction que le serveur.
- **Lot 2** : `POST /api/formulaires/import`. Les gardes de la création,
  une fois pour le lot. Chaque formulaire passe la règle, puis la lecture
  des réglages de l'éditeur (`lireLesReglages`). Les fautifs sont
  refusés avec leurs erreurs (`refuses`), les autres naissent en brouillon
  (`crees`), chacun avec sa trace.
- **Lot 3** : *Importer*, à côté de *Nouveau*, pour qui écrit l'écran.
  La fenêtre lit des `.json` et des `.zip` (fflate, chargé à la demande ;
  les fichiers `.json` de l'archive seuls). Elle montre chaque formulaire,
  valide ou avec ses erreurs, et refuse une nature qui n'est pas celle de
  l'écran. Elle n'envoie que les valides ; un refus du serveur, qui fait
  foi, s'inscrit sur sa ligne. 2 tests.
- **Lot 4** : `lib/formulaires/guide-import.ts`, lu dans la fenêtre (texte
  brut : c'est lui qu'on donne au modèle), copié, téléchargé
  (`guide-import-formulaires.md`). Le guide tient dans un module livré
  avec l'application, derrière la connexion ; pas de route à lui. Un test
  fait passer ses trois exemples dans l'importeur et vérifie qu'il nomme
  tous les types.
- Recette au navigateur (Mur › Restauration, par la direction ; bureau,
  et téléphone en sombre) : le guide se lit dans la fenêtre. Deux
  fichiers : l'exemple de restauration du guide, reconnu (3 questions), et
  une copie fautive, refusée avec son message (« questions[0].reponse : un
  sondage n'a pas de bonne réponse »). *Importer 1 brouillon* crée le
  brouillon : titre, heures, trois jours, le public des 9 classes du
  dernier formulaire, la trace « importé ». La liste dit « 1 formulaire
  importé en brouillon ». Les brouillons de recette sont effacés. L'import
  d'un quiz ne se recette pas ici (le compte de recette n'enseigne pas) :
  il est tenu par les tests de la règle et de la fenêtre.
