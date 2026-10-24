# 0.10.10 — Journal

## 25 oct. 2026

**Question → réponse (Sadik).** La bascule s'allonge : quelles images se reconstruisent ? Une seule ; la recommandation (cache de `next build`, typecheck non refait, tests sans jsdom) est retenue — « Fais le STP. Consignes au cas où on veut faire un revert » (§ 3 du plan).

**Chemin écarté — vitest en threads.** Mesuré à blanc : 154 s contre 157 s, et 8 tests cassés (4 fichiers). Le temps est au chargement des modules (384 s cumulées), que les threads ne partagent pas davantage.

**Mesure — les tests (C).** Avant : ~195 s, jsdom 320 s cumulées. Après : 157 s, jsdom 122 s ; 502 fichiers, 5 379 tests, les mêmes.

**Mesure — la bascule (A, B, C).** Première bascule, cache de Next vide : 361 s de bout en bout ; `next build` 141 s (contre ~210 s), le typecheck n'y étant plus refait. Une construction à blanc après la modification d'une ligne (image `azcpge:mesure`, retirée ensuite ; fichier rétabli) : 104 s, compilation 49 s contre 96 s cache vide. Une bascule ordinaire devrait donc tenir en 5 à 6 minutes, contre 8 à 9.

**Question → réponse (Sadik).** Après la levée d'absence qui échouait en ligne : les tests refont tout à chaque bascule et n'ont rien vu. Proposés : A — ne lancer que les tests touchés par les changements ; B — une base réelle pour les routes qui écrivent. Réponse : « A ».

**Mesure — lot 3.** Contrôle préalable sans changement de code : 41 s (typecheck, lint ; aucun test), contre ~3 min 30. Suite entière, configuration réécrite en motifs : 503 fichiers, 5 383 tests, comme avant plus le test de la levée.

**Chemin écarté — énumérer les fichiers de `lib/` dans la configuration.** Quand `--changed` ne trouve aucun test, vitest affiche ses motifs : la liste de plus de trois cents fichiers noyait la sortie de la bascule. Des motifs, et les 31 fichiers du navigateur seuls nommés.

**Contradiction — `--changed` échouait dès qu'un fichier modifié menait à une feuille de style** : vite chargeait la configuration PostCSS de Tailwind, que vitest ne lit pas. L'essai du lot 3 ne modifiait que le script de bascule et ne pouvait le montrer ; vu au premier changement d'écran (0.23.2). Les tests ne composent plus les styles.
