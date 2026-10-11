# 0.07.1 — Overleaf pour les élèves

Sadik, 11 oct. 2026 : Overleaf s'ouvre aux élèves qui en font la demande.
Ils écrivent à boujaida.sadik@ ; Sadik active leur compte depuis
sisadmin@, dans un écran de *Paramètres*.

## Aujourd'hui

Overleaf est un client OIDC du socle, réservé au rôle `tutor` (0.15, § 7 :
`IDENTITE_CLIENTS_RESERVES`). Un élève qui s'y présente est refusé au
moment de l'autorisation.

## Ce qui change

- **Un accès accordé**, par élève : le socle laisse passer vers Overleaf
  le rôle réservé **ou** un élève à qui l'accès est accordé.
- **Paramètres › Overleaf** (sisadmin@ seul) : les élèves qui ont l'accès,
  d'où on le retire ; un champ pour en ajouter un, par son nom ou son
  adresse.
- La demande se fait par courrier, hors de la plateforme : rien à
  construire pour elle.

## Ce qu'on ne fait pas

- Un accès pour un autre rôle que l'élève : le rôle `tutor` suffit aux
  enseignants.
- Retirer à un élève ses projets Overleaf : retirer l'accès lui ferme la
  porte, ses projets restent dans Overleaf.

## Les lots

| lot | | |
| --- | --- | --- |
| 1 | l'accès accordé | la table des accès ; le socle les lit à l'autorisation |
| 2 | Paramètres › Overleaf | l'écran de sisadmin@ |
