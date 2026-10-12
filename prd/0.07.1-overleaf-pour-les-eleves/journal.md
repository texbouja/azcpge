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

**Relevé (lot 4, 12 oct.).** Option B retenue (Sadik). Migration 0128
passée (sauvegarde `avant-migration-2026-10-12T19-06-20Z`), bascule faite.
`UserCreator.promises.createNewUser` éprouvé à vide dans le conteneur
(chargé ; 33 comptes, ceux des professeurs). Tâches `overleaf-a-creer`
(liste vide) et `overleaf-cree` (adresse non accordée : refus nommé)
éprouvées à la main ; `azcpge-overleaf-eleves.timer` posé
(`poser-les-taches.sh`), premier passage sous systemd : `success`.
Le script n'appelle pas le Node de la machine (aucun depuis le 12 oct.) :
`python3` pour le JSON et l'encodage, `node` dans le conteneur.

**Non éprouvé** : la création réelle d'un compte, le courrier, et l'entrée
de l'élève dans l'atelier — sans écrire à un vrai élève ni créer un compte
Overleaf à blanc, à constater avec le premier élève accordé.

## 12 oct. 2026 — l'élève n'entre pas

**Contradiction.** Le premier élève accordé : compte créé, courrier parti,
mais `/oidc/login/callback` → 500. `OVERLEAF_OIDC_USER_ID_FIELD=sub`
(0.15 § 7) lit un champ que le profil de `passport-openidconnect` ne porte
pas (`sub` y devient `id`) : liaison sous un identifiant nul, déjà tenu par
le compte de l'exploitant, index unique → E11000. Corrigé en `id`.
Rapport : `docs/incidents/2026-10-12-l-eleve-ne-peut-entrer-dans-l-atelier.md`.

**Chemin écarté.** Réécrire à la main la liaison nulle dans Mongo : le
module la remplace seul à la prochaine connexion.
