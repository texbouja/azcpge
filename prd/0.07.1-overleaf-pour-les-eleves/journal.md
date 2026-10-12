# 0.07.1 — journal

## 11 oct. 2026

**Relevé** : aucun lien vers Overleaf dans le code du socle ; on y entre par `tex.mpstar.ma`. La réserve est vérifiée au `/oauth2/authorize` (`lib/identite/auth.ts`, `porteLeRole`).

**Relevé** (recette en ligne, compte de recette avec le rôle `admin`) : *Paramètres › Overleaf* — 206 élèves proposés ; l'élève DÉMO ajouté par son nom, inscrit (`identite.acces_accordes`), puis retiré ; chaque geste tracé. Table vide après la recette.

**Contradiction** : non éprouvé — l'entrée réelle d'un élève dans Overleaf (`/oauth2/authorize`) : un compte de démonstration n'entre nulle part ailleurs que par *Voir comme*, et *Voir comme* ne se connecte pas aux clients OIDC. À constater avec le premier élève qui en fait la demande.

## 12 oct. 2026

**Question** (Sadik) : un courrier à l'élève à l'ouverture, avec la
procédure. Fait (route `acces-overleaf` : à l'ouverture, ou `renvoyer`),
**non basculé** — voir ci-dessous.

**Contradiction.** L'élève accordé passe le socle (`porteLeRole` + accès
accordé), mais Overleaf ne crée aucun compte : `OVERLEAF_OIDC_ALLOWED_EMAIL_DOMAINS
=aucun.invalid` (0.15 § 7, seconde barrière, voulue).
`OIDCAuthenticationManager.mjs` (conteneur) : sans compte de même adresse ni
domaine permis → `return null`, connexion refusée. Le « non éprouvé » du
11 oct. était donc un refus certain. Options présentées à Sadik : A domaine
permis (barrière 2 levée), B tâche qui crée le compte des élèves accordés
(deux barrières gardées ; recommandée), C création à la main.
