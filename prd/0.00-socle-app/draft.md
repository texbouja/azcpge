# Chantier 0.00 — socle-app

Mise en ligne de la version 0 du socle : **az.mpstar.ma** sert le webmail
forké, **image vanilla de Bulwark construite en local** (Dockerfile amont,
aucune modification de code), accédant à l'instance **Stalwart** déjà en
service sur `mail.mpstar.ma`.

Les données utilisateurs de Stalwart, telles qu'elles existent, restent
valides : nous ne touchons ni au serveur, ni à ses comptes.

L'authentification est **maison** : le login du fork, mot de passe et TOTP
vérifiés par Stalwart (seule autorité). Pas de courtier, pas de tiers.

Nom du produit affiché : **Communications**. Locales de travail : **en** et
**fr**. Se souvenir que le projet est sous l'autorité de FOUNDATIONS.md.