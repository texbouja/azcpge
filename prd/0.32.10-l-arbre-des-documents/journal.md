# Journal — 0.32.10

## 14 oct. 2026

**Contradiction** : *Files* montre un nœud partagé dont le parent n'est pas
lisible comme une racine du partage (`racinesPartagees`, `stores/file-store.ts`) ;
l'éditeur et le choix d'un classeur l'écartaient (`cheminDe` → `null`, « une
lignée perdue ne se montre pas »). Deux représentations du même système de
fichiers, deux arbres différents.

**Chemin écarté** : remonter, côté serveur, les dossiers parents d'un partage
pour reconstituer sa lignée — ils ne sont pas lisibles par qui reçoit le
partage, c'est le sens même du partage d'un sous-dossier.
