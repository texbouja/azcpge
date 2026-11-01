# Journal — 0.36.2, l'article en copie

## 1ᵉʳ nov. 2026 — l'ouverture

**Question → réponse (Sadik)** : la copie est-elle la vérité, ou un
instantané à côté du document ? « La vérité vient de la copie, Articles et
Tutoriels sont deux dossiers séparés. » Tout article, et pas seulement ceux
qui viennent de Contenu. Un projet se copie entier, chaque page éditable.

**Chemin écarté — lister le compte `lms` entier pour lire une copie.**
`tousLesNoeuds` parcourt tout le compte à chaque lecture d'article.
Stalwart v0.16.24 filtre `FileNode/query` par `ancestorId` (source,
`crates/jmap/src/file/query.rs`) : le sous-arbre de l'article se lit en un
appel.

**Question (Sadik)** : « un article publié ne peut plus être retiré par son
auteur » — repasser un article publié en brouillon le retire aussi du
blog. Tenu pour un retrait : le bouton *Brouillon* disparaît d'un article
publié, et le PATCH le refuse à son auteur. Réponse attendue.
