# 0.32.11 — Le préambule KaTeX

Sadik, 19 oct. 2026 :

> On commence par le préambule KaTeX, disponible partout où Markdown est
> lu, avec comme première application des `\mathbb` (`\N`, `\Z`, `\Q`,
> `\R`, `\C`, `\K`, `\F`, `\L`). Ajoute la possibilité de régler ces
> définitions dans Paramètres de sisadmin@ (commandes disponibles pour tout
> le monde).

## 1. Ce qu'est le préambule

Une liste de commandes du centre — un nom (`\R`) et sa définition
(`\mathbb{R}`), avec ses arguments `#1`…`#9` s'il en a — que toute formule
reconnaît comme une commande standard. Un réglage du centre : un seul
préambule, lu par tous, écrit par l'administration.

Rien de gardé : les huit `\mathbb` de Sadik. Un préambule vidé reste vide.

## 2. Où il s'applique

Partout où une formule se compose, à l'écran comme au papier :

| | |
|---|---|
| l'écran | `lib/lms/rendu-markdown.ts` (éditeurs, visionneuse, Mur, témoignages, sujets, planches HTML) ; `components/fils/texte.tsx` ; le sous-titre d'un sujet |
| le papier | les sources Typst des planches, des rapports, des documents (`lib/sis/planche.ts`, `lib/sis/rapport-de-colle.ts`) |

Pas le courrier : une formule d'un message part chez un destinataire qui
n'a pas le préambule.

**KaTeX** : l'option `macros`. Une copie neuve par formule — un `\gdef`
écrit dans une formule ne déborde pas sur la suivante, comme aujourd'hui.
Le cache des formules et des blocs tient compte du préambule.

**Typst** : mitex 0.2.7 admet `\newcommand` en tête de la formule (éprouvé
le 19 oct., arguments compris). Le préambule y entre en `\newcommand`, par
la fonction `math:` de cmarker ; les sources le reçoivent en argument, et
restent pures.

## 3. Ce qui se refuse

Un nom `\` suivi de lettres, sans doublon ; une définition non vide,
accolades équilibrées, arguments `#1`…`#n` sans trou ; ni définition dans la
définition (`\def`, `\newcommand`…), ni redéfinition de ce qui structure une
formule (`\begin`, `\left`…) ; aucun cycle entre commandes ; et KaTeX doit
composer la commande. Au plus 100 commandes.

## 4. Les lots

| Lot | Ce qui se passe |
|---|---|
| 1 — le préambule | pur et éprouvé (`lib/lms/preambule.ts`), en base (`parametres`, `preambule`), l'API (GET pour tout lecteur du LMS, PUT pour l'administration) |
| 2 — l'écran | le rendu Markdown, les fils, le sous-titre d'un sujet ; chargé une fois par page |
| 3 — le papier | les sources Typst reçoivent le préambule |
| 4 — le réglage | *Paramètres › Préambule*, pour l'administration ; vérifié au téléphone |

## Clôture

**Clos le 7 nov. 2026, sans recette.** Ce qui restait (« l'onglet vérifié au téléphone, en ligne, sous sisadmin@ ») était une recette ; Sadik la lève : le code est en ligne depuis, et l'usage en tient lieu.
