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

**Réponse (Sadik)** : « Au lieu de maintenir un bouton brouillon (un peu
étrange), pourquoi ne pas simplement permettre au rédacteur de rééditer et
enregistrer. » Le bouton *Brouillon* s'en va de la modale : un article se
publie, puis se réédite et s'enregistre. Un brouillon d'avant reste lisible
de son seul auteur, et se publie de même.

**Contradiction — le dossier « Concours ».** Sadik demande que les sujets
validés aillent « dans le dossier Concours » ; la racine que la publication
emploie depuis 0.64.1 s'appelle *Sujets de concours*, et la tâche de nuit
`sujets-dans-fichiers` la tient sous ce nom. Gardée telle quelle : le
principe demandé — la copie à la validation, l'original chez l'auteur
jusque-là — est déjà le sien.

**Chemin écarté — corriger le document dans les Files de l'auteur.** Qui
valide écrirait au nom de l'auteur, contre la règle « seul le propriétaire
écrit » (12 oct.). La correction part avec la publication, et la fiche
corrigée reste à la proposition.
