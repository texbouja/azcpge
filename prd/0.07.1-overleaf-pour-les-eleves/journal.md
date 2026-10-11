# 0.07.1 — journal

## 11 oct. 2026

**Relevé** : aucun lien vers Overleaf dans le code du socle ; on y entre par `tex.mpstar.ma`. La réserve est vérifiée au `/oauth2/authorize` (`lib/identite/auth.ts`, `porteLeRole`).

**Relevé** (recette en ligne, compte de recette avec le rôle `admin`) : *Paramètres › Overleaf* — 206 élèves proposés ; l'élève DÉMO ajouté par son nom, inscrit (`identite.acces_accordes`), puis retiré ; chaque geste tracé. Table vide après la recette.

**Contradiction** : non éprouvé — l'entrée réelle d'un élève dans Overleaf (`/oauth2/authorize`) : un compte de démonstration n'entre nulle part ailleurs que par *Voir comme*, et *Voir comme* ne se connecte pas aux clients OIDC. À constater avec le premier élève qui en fait la demande.
