# 0.32.7 — L'en-tête YAML

Sadik, 10 oct. 2026 : le YAML, dans l'éditeur et dans *Publications* —
pour l'instant **le support seul** ; les usages suivront. Le premier : le
genre d'un document et ce qu'on en fait ne se décideront plus par
l'endroit où il est rangé, mais par sa métadonnée `type`.

## L'en-tête

Celui d'Obsidian et de Pandoc : en tête du document, entre deux lignes
`---` (la seconde peut être `...`).

```markdown
---
type: cours
---
# Les suites réelles
```

Ce qui n'est pas une table YAML valide reste un en-tête — signalé dans
l'éditeur, ignoré ailleurs. Sans ligne de fermeture, il n'y a pas
d'en-tête : le texte se lit comme avant.

## Le type

| `type` | ce que c'est |
| --- | --- |
| `cours` | un document de cours |
| `exercices` | un recueil d'exercices |
| `ds` | un devoir surveillé |
| `dl` | un devoir libre |
| `concours` | un sujet de concours |
| `colle` | une planche de colle unique |
| `banque` | un recueil de planches de colle |

## Ce que fait le support

- **Partout où le texte se rend** — la visionneuse de l'éditeur,
  *Publications*, la présentation, le PDF : l'en-tête ne s'affiche pas
  comme du texte ; il ne fait ni filet, ni titre, ni diapositive.
- **L'éditeur Markdown** : l'en-tête est coloré comme du YAML ; la
  complétion propose `type` et ses valeurs ; une erreur de YAML, ou un
  type inconnu, est soulignée.
- **Le texte riche** garde l'en-tête tel quel : il ne s'y édite pas, il
  ne s'y perd pas.
- **Publications** : le type d'un document se lit à côté de son titre,
  quand on l'ouvre — la liste ne lit pas les documents.

## Ce qu'on ne fait pas encore

Aucun usage ne dépend du type : la banque reste ce qui est rangé dans
`Contenu/Banque`. Le passage de l'emplacement au type est le premier
usage à venir — un chantier à lui.

## Les lots

| lot | | |
| --- | --- | --- |
| 1 | lire l'en-tête | le séparer du texte ; le rendu, la présentation et le PDF l'ignorent |
| 2 | l'éditeur | la coloration, la complétion, les erreurs ; le texte riche le garde |
| 3 | Publications | le type, à côté du titre |
