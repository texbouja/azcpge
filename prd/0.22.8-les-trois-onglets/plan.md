# 0.22.8 — Les trois onglets d'une planche

Sadik, 6 oct. 2026 : dans *Mes colles › Planche*, tout Markdown saisi se
perd si l'on clique *Fichier* ; passer de *Texte* à *Markdown* abîme le
contenu. Sa proposition : **chaque onglet garde son contenu, aucune
conversion ; l'aperçu les cumule**, dans l'ordre *Texte → Markdown →
Fichier* — une introduction, le corps de l'énoncé, une figure à la fin. Un
seul onglet employé reste une planche entière.

## Ce que le dépôt montrait

- Une planche ne portait **qu'un contenu**, celui de son `mode`
  (`source`) : passer d'un onglet à l'autre convertissait (riche ↔
  Markdown, `markdownEnTiptap` — avec pertes) ou vidait (vers *Fichier*).
- À l'enregistrement, **le fichier était supprimé du dossier** dès que la
  planche quittait le mode *Fichier*.

## Ce qui change

| | avant | désormais |
| --- | --- | --- |
| stockage | `mode` + `source` (un contenu) | `riche`, `markdown`, `fichier` (migration 0113, additive) ; `mode` = l'onglet laissé ouvert |
| changer d'onglet | conversion ou perte, une confirmation | rien ne bouge ; un point sur chaque onglet qui porte un contenu |
| ordre des onglets | Fichier, Texte, Markdown | **Texte, Markdown, Fichier** — celui de l'énoncé |
| énoncé composé | le contenu du mode | le riche (en Markdown), puis le Markdown, puis le fichier |
| le fichier | supprimé en quittant le mode | gardé tant qu'il n'est ni remplacé ni retiré |

Le cumul vaut partout où l'énoncé se compose ou se montre : l'aperçu et le
PDF de la planche, l'énoncé de l'évaluation, les demi-feuilles du groupe,
le rapport envoyé, l'impression des rapports, la carte de rapport (élève,
direction).

**Les lignes d'avant 0113** se lisent par leur `source` selon leur `mode`
(`contenuDeLaPlanche`), le temps que la migration passe ; elle les remplit.
`source` ne s'écrit plus. Une migration qui la retire viendra plus tard,
seule.

## Étapes

1. Code et migration, commités ; gates.
2. **La migration d'abord** (0113), puis la bascule — jamais ensemble.
3. Recette : le colleur de démonstration, *Voir comme*.
