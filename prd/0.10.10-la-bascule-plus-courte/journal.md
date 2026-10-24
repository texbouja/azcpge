# 0.10.10 — Journal

## 25 oct. 2026

**Question → réponse (Sadik).** La bascule s'allonge : quelles images se reconstruisent ? Une seule ; la recommandation (cache de `next build`, typecheck non refait, tests sans jsdom) est retenue — « Fais le STP. Consignes au cas où on veut faire un revert » (§ 3 du plan).

**Chemin écarté — vitest en threads.** Mesuré à blanc : 154 s contre 157 s, et 8 tests cassés (4 fichiers). Le temps est au chargement des modules (384 s cumulées), que les threads ne partagent pas davantage.

**Mesure — les tests (C).** Avant : ~195 s, jsdom 320 s cumulées. Après : 157 s, jsdom 122 s ; 502 fichiers, 5 379 tests, les mêmes.

**Mesure — la bascule (A, B, C).** Première bascule, cache de Next vide : 361 s de bout en bout ; `next build` 141 s (contre ~210 s), le typecheck n'y étant plus refait. Une construction à blanc après la modification d'une ligne (image `azcpge:mesure`, retirée ensuite ; fichier rétabli) : 104 s, compilation 49 s contre 96 s cache vide. Une bascule ordinaire devrait donc tenir en 5 à 6 minutes, contre 8 à 9.
