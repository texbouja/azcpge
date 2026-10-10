# 0.32.8 — journal

## 11 oct. 2026

**Relevé** : *Files* va par chemins (`currentPath`, WebDAV), non par nœuds ; l'éditeur ouvrait par nœud (`?doc=`). Il ouvre aussi par chemin depuis `Contenu/` (`?chemin=Cours/Suites.md`), que *Files* connaît. L'aperçu Markdown de Bulwark est `SimpleMarkdown` (`components/files/file-preview-modal.tsx`).

**Chemin écarté** : soupçonner *Files* de perdre son chemin. La recette double-cliquait un dossier ; dans *Files*, un clic simple l'ouvre déjà, et le second clic ramenait à la racine (`navigate(null)` relevé dans `localStorage`). Au clic simple, le chemin est juste (`/files/Contenu`). Rien à corriger.

**Relevé** (recette en ligne, *Files* du compte de recette — *Voir comme* n'y vaut pas : *Files* lit par le client JMAP du navigateur) : menu d'un `.md` de `Contenu/` — *Aperçu*, *Ouvrir dans l'éditeur*, puis les entrées de Bulwark. L'aperçu : la formule (KaTeX), *Théorème 1*, l'en-tête YAML écarté, la table des matières. *Ouvrir dans l'éditeur* → `…/editeurs/markdown?chemin=Recette%20files.md`, le document ouvert, enregistré. Documents et dossier `Contenu` de recette détruits.
