# 0.22.8 — journal

## 6 oct. 2026

**Relevé** — avant migration : 64 planches en Markdown (63 avec texte),
une en *Fichier* dont le fichier n'existe plus, aucune en riche. Les
contenus perdus avant ce chantier par un changement d'onglet ne se
retrouvent pas.

**Chemin écarté** — garder un seul contenu et convertir mieux : la
conversion riche ↔ Markdown ne peut pas être fidèle dans les deux sens
(HTML, constructions que l'éditeur n'a pas), et *Fichier* n'a pas de texte
où convertir. Cumuler supprime la question.

**Question** — Sadik, pendant la recette : ses suggestions n'étaient pas
assez mûries ; remettre le système dans son état d'avant, et reprendre
l'édition des planches dans un chantier neuf, sur une autre architecture
(un dépôt de fichiers commun aux planches d'une séance, inclus dans le
Texte ou le Markdown ; Texte et Markdown exclusifs ; des wikilinks).
Réponse : **chantier abandonné**, code retiré (révert de `7c0bf616` et
`98b08c5f`). La migration 0113 reste — appliquée, additive : `riche` et
`markdown` existent, aucun code ne les lit. Relevé avant le retour : une
seule planche écrite par le code abandonné, celle de la recette (classe
DÉMO) ; aucune planche réelle n'avait perdu son `source`.
