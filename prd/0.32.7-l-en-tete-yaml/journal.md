# 0.32.7 — journal

## 10 oct. 2026

**Relevé** : dépendances ajoutées, versions exactes — `yaml` 2.9.1 (11 sept. 2026 ; types fournis, navigateur et serveur) et `@codemirror/lang-yaml` 6.1.3 (`yamlFrontmatter`, qui loge le YAML en tête d'une autre langue). `js-yaml` n'était présent que par transitivité : écarté, une dépendance indirecte peut disparaître à la mise à jour d'un tiers.

**Relevé** : `@lezer/yaml` marque les valeurs simples `content` — comme `@lezer/markdown` ses paragraphes. Teindre `content` partout aurait teint tout le texte : la teinte des valeurs est un `HighlightStyle` limité à `yamlLanguage` (`scope`).

**Relevé** : un `[` tapé dans l'éditeur se ferme de lui-même (`closeBrackets`) : `type: [cours` devient `[cours]`, une liste valide — la recette d'une erreur YAML passe par `type: cours: x`.

**Relevé** (recette en ligne, *Voir comme*) : éditeur — clés et valeurs colorées ; l'aperçu sans en-tête ; `type: ex` propose `exercices` ; `type: exroman` souligné (avertissement), `type: cours: x` souligné (erreur) ; enregistré, le texte commence par l'en-tête. Texte riche — l'en-tête montré à part, absent du texte, intact après une modification enregistrée. Publications — l'élève lit « Cours » à côté du titre, aucun YAML dans le texte ; deux diapositives (l'en-tête n'en fait pas) ; le PDF se compose. Données de recette détruites.
