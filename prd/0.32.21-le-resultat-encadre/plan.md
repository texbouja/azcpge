# 0.32.21 — Le résultat encadré

Sadik, 6 nov. 2026 : « Dans les corrigés Markdown des DS et des sujets de
concours, le callout `[!important]` produit une décoration normale avec le
titre *Important*. Cela ne convient pas à un résultat qu'on veut juste
encadrer. […] une frame plus simple, avec une couleur d'accentuation tout
autour de la frame en filet plus fin, et surtout sans titre. »

## Ce qui change

`> [!important]` encadre un résultat :

- **un filet fin tout autour**, de la couleur d'accent de l'encadré, sans
  fond ni barre épaisse ;
- **sans titre** : ni « Important », ni icône ;
- un titre que l'auteur écrit lui-même sur la ligne du marqueur
  (`> [!important] Conclusion`) reste, en texte ordinaire ;
- **à l'écran comme dans les PDF** (documents, articles, planches, rapports).

Les autres encadrés ne changent pas.

## État — livré le 6 nov. 2026

Livré. Éprouvé sur un corrigé d'essai : une formule seule encadrée, une
conclusion à titre d'auteur, un encadré ordinaire à côté — à l'écran et en
PDF.
