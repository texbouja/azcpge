# 0.20.2 — journal

## 10 oct. 2026

**Question** : quatre publications retirées sont en base (trois de Sadik, une de taibi.mimoun@) ; qu'en faire ? — **réponse de Sadik** : les supprimer toutes ; leurs fichiers restent dans Files.

**Relevé** : *Retirer* (`retirerPublication`) fermait le dossier aux lecteurs (`appliquerLePartage(…, false)`) et posait `retiree_le` ; la ligne restait, montrée grisée dans la liste de l'auteur. Les fils (`fils`, nature `publication`) n'ont pas de clé étrangère vers l'objet : la suppression les efface elle-même ; leurs messages suivent (`ON DELETE CASCADE`). Les classes, cohortes, droits et pièces d'une publication suivent sa ligne (`ON DELETE CASCADE`). Une pièce programmée attend dans `À venir/<publication>` : la suppression la ramène dans le dossier.
