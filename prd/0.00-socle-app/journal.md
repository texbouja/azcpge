# 0.00 — socle-app : journal

Ajout seul, daté. Question / Contradiction / chemin écarté.

## 2026-09-16

**Question — « adossé à un serveur d'identité » ?** Ma lecture première
reproduisait le schéma `pim` (Bulwark client OIDC d'Authentik). Réponse de
Sadik : changement de prémisse — il n'y a plus que deux applications conçues
pour fonctionner ensemble (le socle et Stalwart) ; l'expérience du schéma
multi-apps à courtier (session d'application survivant à la déconnexion) fait
abandonner la voie. → **chemin écarté, documenté** : Authentik (et toute
identité tierce) ne sera pas repris pour le socle ; l'identification s'écrit
chez nous, v0 = login du fork contre Stalwart. Acté dans FOUNDATIONS.

**Question — RBAC et rôles du SIS.** Répondue : les rôles sont des données du
métier (non-temporel) → ils vivent dans la base PostgreSQL du SIS/LMS, par
mailbox, jamais dans la couche d'identité. Invariant : rien de métier dans la
couche d'attestation ; quoique la session du socle ne porte que l'identité.

**Question — nom d'affichage du socle.** « Courrier » (comme `pim`) était ma
proposition. Réponse de Sadik : **Communications**.

**Question — locales.** Réponse : `en` et `fr` sont renseignées dans le dev ;
les autres restent supportées mais non renseignées. Locale par défaut à la
construction : `fr`.

**Question — droits d'écriture de `deploy` sur `/opt/azcpge`.** Le dépôt est
`ubuntu:ubuntu`, `deploy` ne peut pas écrire, or la bascule sous `deploy`
exécute les gates (npm ci). Modèle observé sur `/opt/cpge` : racine
`deploy:deploy` + ACL `user:ubuntu:rwX`/`user:deploy:rwX` (et default), contenu
conservé `ubuntu:ubuntu`. → commandes exactes à Sadik (lot 2).

**Contradiction — CORS Stalwart.** Craignant une origine `az.mpstar.ma` à
ajouter dans Stalwart (config en RocksDB, non lisible), un sondage OPTIONS
montre `access-control-allow-origin: *` pour l'origine `az.mpstar.ma` comme
pour `pim.mpstar.ma`. → aucune retouche Stalwart, l'inconnue fond.

**Contradiction — loader Docker.** `deploy` est membre du groupe `docker` ;
l'utilisateur courant n'en fait pas partie. Conformément à la directive
Sadik : toute construction/déploiement Docker passe par `sudo -u deploy`,
jamais `sudo` vers `root` (inscrit dans AGENTS.md, lot 1).

**Contradiction — le trafic `az.mpstar.ma`, déjà routé.** Sans vhost `az` dans
nginx, `https://az.mpstar.ma/` répond 302 vers `/flows/-/default/authentication/`
(Authentik) : le nom est attrapé par le premier bloc 443 des sites-enabled
(`login.mpstar.ma`, passé en défaut car aucun `server_name` ne matche).
C'est la surface courtier du schéma antérieur — celle qu'on remplace. Le vhost
`az` par `server_name az.mpstar.ma` (exact) reprendra le trafic 80 et 443 ;
rien à faire du côté d'Authentik, qui retrouve une surface qu'il ne voit plus.

**À venir — compte de recette.** Un compte Stalwart réel, et si possible un
second avec TOTP activé (`totp_required`), pour la recette du lot 6.