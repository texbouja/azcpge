# 0.35 — Journal

## 2026-10-11

**Chemin écarté.** Situer un bloc par son numéro de ligne (`j.map` de
markdown-it, que `rendreParBlocs` lit) : il compte les lignes du texte
**après** `sansEntete` et `sansSources`, qui retirent l'en-tête YAML et les
sources de la banque — décalé d'autant. Retenu : chercher la source du bloc
dans le texte de l'éditeur, en début de ligne, à son rang parmi les blocs
identiques (`lib/lms/recherche-inverse.ts`).

**Chemin écarté.** La recherche directe au Ctrl+clic de l'éditeur :
CodeMirror y pose un second curseur (`basicSetup`), geste que les
utilisateurs de l'éditeur ont déjà.
