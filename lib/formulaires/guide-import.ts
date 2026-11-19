/**
 * **Le guide d'import des formulaires, à l'intention des modèles d'IA**
 * (chantier 0.68.3). Servi par l'écran d'import (lire, copier, télécharger).
 *
 * Un test (`formulaires-guide.test.ts`) fait passer chacun de ses exemples
 * JSON dans l'importeur : le guide ne peut pas dériver de la règle
 * (`import.ts`). Les blocs de code sont clôturés par « ~~~ », et les clés
 * citées entre guillemets droits, pour que le texte tienne dans un gabarit.
 */
export const GUIDE_D_IMPORT = String.raw`# Produire un formulaire pour AZcpge

Ce guide s'adresse à un modèle d'IA chargé de rédiger un **quiz** ou un **sondage** que la plateforme AZcpge importera. Suis-le à la lettre : la plateforme vérifie chaque fichier et refuse ce qui s'en écarte, en indiquant l'endroit fautif.

## Ce que tu rends

**Un seul fichier JSON**, valide, encodé en UTF-8, sans texte autour (ni explication, ni bloc de code Markdown si on te demande le fichier lui-même). Il contient soit **un formulaire**, soit **une liste de formulaires** :

~~~json
{
  "format": "azcpge.formulaire",
  "version": 1,
  "formulaires": [
    { "nature": "quiz", "titre": "Premier", "questions": [ { "type": "texte_long", "enonce": "Une remarque ?" } ] },
    { "nature": "quiz", "titre": "Second", "questions": [ { "type": "texte_long", "enonce": "Une autre ?" } ] }
  ]
}
~~~

Dans une liste, "format" et "version" se mettent une fois, en tête. Plusieurs fichiers peuvent aussi être réunis dans une archive ".zip".

**Un quiz se publie seul** : la plateforme en retient un par publication, et le range dans un fichier à son nom. Pour un quiz, rends de préférence un fichier par quiz, nommé d'après son titre, terminé par ".quiz.json" (par exemple "Normes et distances.quiz.json").

## Un formulaire

| Clé | Obligatoire | Valeur |
|---|---|---|
| "format" | oui (sauf dans une liste) | "azcpge.formulaire" |
| "version" | oui (sauf dans une liste) | 1 |
| "nature" | oui | "quiz" (évalué, au LMS) ou "sondage" (sans note, au Mur) |
| "titre" | oui | 200 caractères au plus |
| "description" | non, quiz seulement | ce que le quiz évalue, en Markdown |
| "prerequis" | non, quiz seulement | ce qu'il suppose acquis, en Markdown (une liste à puces convient) |
| "correction" | non, quiz seulement | quand l'élève voit le détail de sa correction : "aussitot", "a_la_fermeture" (par défaut) ou "jamais" ; sa note globale, il la voit toujours dès sa copie rendue |
| "modifiable" | non | l'élève peut-il reprendre sa réponse : false par défaut pour un quiz, true pour un sondage |
| "anonyme" | non, sondage seulement | true pour des réponses sans nom (elles ne se reprennent pas) |
| "ouvre_le", "ferme_le" | non | heures du centre, "AAAA-MM-JJTHH:MM" ; la fermeture suit l'ouverture ; sans elles, le formulaire s'ouvre à sa publication et ne ferme pas |
| "questions" | oui | une liste de 1 à 200 questions |

Toute autre clé est refusée : n'en invente pas.

## Une question

| Clé | Pour quels types | Valeur |
|---|---|---|
| "type" | tous | voir la table suivante |
| "enonce" | tous | l'énoncé, en Markdown, 4000 caractères au plus |
| "choix" | choix_unique, choix_multiple, classement | 2 à 20 textes, tous différents |
| "reponse" | quiz seulement : choix_unique, choix_multiple, vrai_faux, nombre, texte_court | la bonne réponse (voir plus bas) |
| "points" | quiz seulement, une question qui a une "reponse" | un nombre positif (demi-points permis), 100 au plus ; 1 par défaut |
| "tolerance" | nombre | l'écart admis autour de la réponse, positif ou nul |
| "min", "max" | echelle | deux entiers, min < max ; 1 et 5 par défaut |
| "obligatoire" | tous | true par défaut dans un quiz, false dans un sondage |
| "nom" | tous, facultatif | un identifiant unique : minuscules, chiffres, "_", une lettre en tête ; donné automatiquement sinon |

| "type" | Ce que l'élève fait | "reponse" attendue |
|---|---|---|
| "choix_unique" | coche un choix | un texte **identique, caractère pour caractère**, à l'un des "choix" |
| "choix_multiple" | coche plusieurs choix | une liste de choix, identiques à ceux de "choix" ; tous et seuls ceux-là sont justes |
| "vrai_faux" | répond Vrai ou Faux | true ou false |
| "nombre" | écrit un nombre | un nombre JSON (6, 0.5 ; jamais "6" entre guillemets), avec une "tolerance" si la réponse est approchée |
| "texte_court" | écrit un mot | le texte exact attendu ; préfère un autre type si plusieurs écritures sont justes |
| "texte_long" | rédige | pas de réponse : la question n'est pas notée |
| "echelle" | choisit une note de "min" à "max" | pas de réponse |
| "classement" | ordonne les choix | pas de réponse |

**La notation.** Une question notée rapporte ses "points" si sa réponse est entièrement juste, et rien sinon : un choix multiple à moitié juste rapporte 0. La note sur 20 est la somme des points obtenus sur la somme des points des questions notées.

## Écrire les textes

- **Markdown** dans "enonce", "choix", "description", "prerequis" : gras, italique, listes, code.
- **Formules en LaTeX**, rendues par KaTeX : "$...$" dans la ligne, "$$...$$" centrées. Les commandes usuelles (\mathbb, \mathcal, \operatorname, \dfrac, \leqslant, matrices pmatrix) sont disponibles.
- **Dans le JSON, chaque barre oblique inverse se double** : écris "$\\mathbb{R}$" pour obtenir $\mathbb{R}$, "$\\|x\\|_2$" pour $\|x\|_2$. Un "\n" dans une chaîne est un retour à la ligne.
- Les barres verticales sont permises dans un choix : "$|z|$", "$|||A|||_\\infty$".
- Pas de HTML, pas d'images, pas de liens vers l'extérieur.

## Rédiger un bon quiz

- Une question, une idée ; l'énoncé ne trahit pas la réponse.
- Des distracteurs plausibles, de même forme que la bonne réponse, et tous différents.
- Pour un choix multiple, au moins un choix juste et un choix faux ; l'énoncé dit qu'on peut en cocher plusieurs (« Cocher… »).
- Varie les types ; mets plus de points aux questions plus exigeantes.
- Vérifie chaque bonne réponse : une erreur de corrigé coûte des points aux élèves.

## Exemple : un quiz

~~~json
{
  "format": "azcpge.formulaire",
  "version": 1,
  "nature": "quiz",
  "titre": "Normes et distances",
  "description": "Six questions sur les **normes usuelles** de $\\mathbb{K}^d$ et de $\\mathcal{M}_d(\\mathbb{K})$.",
  "prerequis": "- Le chapitre « Normes et distances ».\n- Le rayon spectral $\\rho(A)$.",
  "correction": "a_la_fermeture",
  "questions": [
    {
      "type": "choix_unique",
      "enonce": "Quel axiome une semi-norme n'est-elle pas tenue de vérifier ?",
      "choix": ["La positivité", "La séparation", "L'homogénéité", "L'inégalité triangulaire"],
      "reponse": "La séparation"
    },
    {
      "type": "choix_multiple",
      "enonce": "Cocher les parties fermées de $\\mathcal{M}_d(\\mathbb{C})$, pour $d \\geqslant 2$.",
      "choix": ["$\\{A \\mid \\det A = 1\\}$", "$\\mathrm{GL}_d(\\mathbb{C})$", "$\\{A \\mid \\operatorname{rg} A \\leqslant 1\\}$"],
      "reponse": ["$\\{A \\mid \\det A = 1\\}$", "$\\{A \\mid \\operatorname{rg} A \\leqslant 1\\}$"],
      "points": 2
    },
    {
      "type": "vrai_faux",
      "enonce": "Sur $\\mathbb{R}[X]$, les normes $\\|\\cdot\\|_1$ et $\\|\\cdot\\|_\\infty$ sont équivalentes.",
      "reponse": false
    },
    {
      "type": "nombre",
      "enonce": "Soit $A = \\begin{pmatrix} 1 & -2 \\\\ 3 & 4 \\end{pmatrix}$. Calculer $|||A|||_1$.",
      "reponse": 6,
      "points": 1.5
    },
    {
      "type": "nombre",
      "enonce": "Donner $\\sqrt{2}$ à $10^{-2}$ près.",
      "reponse": 1.414,
      "tolerance": 0.01
    },
    {
      "type": "texte_long",
      "enonce": "Quelle notion vous a paru la plus difficile ?",
      "obligatoire": false
    }
  ]
}
~~~

## Exemple : une semaine de restauration (un sondage)

Une question "choix_multiple" par jour, les repas en choix, sans réponse :

~~~json
{
  "format": "azcpge.formulaire",
  "version": 1,
  "nature": "sondage",
  "titre": "Réservations du 30 novembre au 5 décembre",
  "ouvre_le": "2026-11-24T20:30",
  "ferme_le": "2026-11-26T19:00",
  "questions": [
    { "type": "choix_multiple", "nom": "lundi_30_11", "enonce": "Lundi 30 novembre", "choix": ["Petit-déjeuner", "Déjeuner", "Dîner"] },
    { "type": "choix_multiple", "nom": "mardi_01_12", "enonce": "Mardi 1 décembre", "choix": ["Petit-déjeuner", "Déjeuner", "Dîner"] },
    { "type": "choix_multiple", "nom": "mercredi_02_12", "enonce": "Mercredi 2 décembre", "choix": ["Petit-déjeuner", "Déjeuner", "Dîner"] }
  ]
}
~~~

## Avant de rendre le fichier

1. Le JSON se lit : guillemets droits, virgules, aucune virgule finale, barres obliques inverses doublées.
2. "format" vaut "azcpge.formulaire", "version" vaut 1, "nature" est "quiz" ou "sondage".
3. Chaque "reponse" d'un choix est recopiée **exactement** d'un "choix".
4. Les nombres sont des nombres, pas des textes.
5. Aucune clé inventée ; "description", "prerequis", "correction", "reponse" et "points" seulement dans un quiz.

## Si la plateforme refuse le fichier

Elle dit chaque erreur avec son chemin, par exemple :

~~~text
questions[3].reponse : « 7 » n’est pas parmi les choix
questions[5].type : l’un de : choix_unique, choix_multiple, vrai_faux, nombre, texte_court, texte_long, echelle, classement
~~~

On te recopiera ces lignes : corrige exactement ce qu'elles désignent, et rends de nouveau le fichier entier.
`;
