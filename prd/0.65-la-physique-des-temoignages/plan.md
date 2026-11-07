# 0.65 — La physique des témoignages

Sadik, 18 oct. 2026 :

> Ajoute la section Physique dans Témoignages selon le modèle en place —
> les figures reconstituées en SVG (et non extraites du PDF par Cairo).

## 1. Ce qui est

Le recueil 2026 (`xens-temoignages_2026.pdf`) porte, outre les
mathématiques, 25 planches de physique — Physique LSR (11), Physique U (1),
Physique X (12), ADS Physique (1) — et 19 figures, toutes en TikZ. Le
recueil n'en avait retranscrit que les mathématiques (0.39).

## 2. Le modèle

Celui des mathématiques, dans Files (0.62) : une planche par fichier
Markdown dans `Témoignages/2026/`, son en-tête (`matiere: physique`,
`concours`, `epreuve`, `precision`, `numero`, `chapitres` — les titres du
programme de physique MP, mot pour mot), l'énoncé, puis un encadré
`[!temoignage]` par témoignage, titré de sa note. L'écran *Physique* vient
de lui-même : une matière est ce que ses planches déclarent.

## 3. Les figures

**Reconstituées**, non extraites : du SVG écrit à la main, d'après le PDF,
dans `Témoignages/2026/` à côté des planches (`Physique LSR — 01.svg`), et
inclus par `![[…]]`. Trait sombre sur fond transparent, polices du système
(une image ne voit pas les polices de la page), libellés en texte : sisadmin@
les corrige dans Files. Les chevauchements du PDF sont corrigés.

Ce qui manquait à l'écran :

- la carte d'une planche reçoit les images du dossier de son année, et rend
  celles que son texte inclut ;
- une figure SVG porte sa classe, et l'écran sombre l'inverse ;
- `poser-dans-files` écrit aussi sous `Témoignages/` (`racine=temoignages`).

## 4. Les lots

| Lot | Ce qui se passe |
|---|---|
| 1 — les figures à l'écran | ce qui précède, et la bascule |
| 2 — les figures | les 19 SVG, chacun comparé au PDF, au bureau et au téléphone |
| 3 — les planches | les 25 planches retranscrites, posées dans Files avec leurs figures |

## Clôture

**Clos le 7 nov. 2026, sans recette.** Ce qui restait (« la bascule, puis une figure vue dans l'éditeur et au téléphone ») était une recette ; Sadik la lève : le code est en ligne depuis, et l'usage en tient lieu.
