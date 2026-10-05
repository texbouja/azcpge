# 0.01.1 — journal

## 6 oct. 2026

**Question** — Sadik : l'onglet de la page de connexion dit « Webmail »
(l'identité de Bulwark) ; « AZcpge » n'apparaît qu'une fois connecté.

Relevé : le serveur pose bien `<title>AZcpge</title>`, et `/api/config`
répond `AZcpge`. Mais `useConfig()` part de `appName: 'Webmail'` tant que
la configuration n'est pas lue. Par `/` ou `/fr`, l'application de courrier
écrit ce défaut dans l'onglet (vu à 430 ms), puis renvoie à la connexion ;
celle-ci ne réécrivait le titre que si un serveur JMAP était connu
(`if (serverUrl)`) — selon l'ordre des réponses, « Webmail » restait. Ni
favicon ni logo de Bulwark ne se chargent : le titre seul.

Correction : aucun titre ne s'écrit tant que la configuration n'est pas
lue ; la connexion écrit le nom dès qu'elle l'est, serveur JMAP ou non.
