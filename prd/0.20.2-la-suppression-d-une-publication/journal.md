# 0.20.2 — journal

## 10 oct. 2026

**Question** : quatre publications retirées sont en base (trois de Sadik, une de taibi.mimoun@) ; qu'en faire ? — **réponse de Sadik** : les supprimer toutes ; leurs fichiers restent dans Files.

**Relevé** : *Retirer* (`retirerPublication`) fermait le dossier aux lecteurs (`appliquerLePartage(…, false)`) et posait `retiree_le` ; la ligne restait, montrée grisée dans la liste de l'auteur. Les fils (`fils`, nature `publication`) n'ont pas de clé étrangère vers l'objet : la suppression les efface elle-même ; leurs messages suivent (`ON DELETE CASCADE`). Les classes, cohortes, droits et pièces d'une publication suivent sa ligne (`ON DELETE CASCADE`). Une pièce programmée attend dans `À venir/<publication>` : la suppression la ramène dans le dossier.

**Relevé** (recette en ligne, par *Voir comme* le professeur DÉMO) : une publication à deux pièces, l'une programmée au 1ᵉʳ déc., et un commentaire ; supprimée depuis sa page : la liste ne la montre plus, l'API rend 404 ; en base 0 publication, 0 pièce, 0 fil. Dans `lms`, son dossier demeure avec les deux fichiers — la pièce programmée ramenée d'`À venir`, dont le sous-dossier est parti —, partagé avec le seul auteur. Dossier de recette détruit ensuite.

**Relevé** (lot 2) : migration 0121 passée après le déploiement, sauvegarde d'abord. Quatre publications retirées supprimées (trois de Sadik, une de taibi.mimoun@) ; 18 publications restent, aucune retirée.

