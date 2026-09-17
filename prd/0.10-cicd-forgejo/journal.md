# 0.10 — cicd-forgejo : journal

Les entrées s'ajoutent datées ; rien ici de l'avancement (c'est `git log`).

## 2026-09-16

**Exclu à ce jour** — le chantier est suspendu sans exécution : la mécanique
`prd/` est elle-même exclue jusqu'à nouvel ordre. Aucun lot n'a été ouvert ;
le dossier reste posé pour l'intention, Forgejo toujours désactivé dans le
système.

## 2026-09-16

**Question** — la bascule doit-elle rester hors Forgejo, ou veut-on, plus
tard, un workflow `bascule.yml` en `workflow_dispatch` qui réexécute
`scripts/bascule.sh` tel quel ? Par défaut (plan) : **hors Forgejo** — la
règle d'or veut une commande exécutée par un humain en tmux détaché, et la
forge ne doit pas devenir un acteur du déploiement. À trancher pour la
portée exacte du lot 3.

**Question** — compatibilité runner ↔ serveur : le binaire Forgejo posé est
15.0.2-1+noble ; le paquet `forgejo-runner` candidat en apt est 13.1.0-1~noble.
Quelle version du runner apparier au serveur 15.0.2 (doc de la version posée,
binaire correspondant si apt ne l'a pas) ? Partie intégrante du lot 2.

**Question** — comptes : créé-on l'admin Forgejo par CLI (`forgejo admin
user create`, en `sudo -u git`) ou par l'écran d'installation web ? Et
faut-il un compte technique pour les builds, ou suffit-il du compte `sadik` ?