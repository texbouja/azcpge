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

## Amendement — Sadik, 12 oct. 2026 : le compte et le courrier

> Le réglage envoie un courriel à l'élève et lui indique la procédure pour
> se connecter.

**Ce qui l'empêchait.** L'élève accordé passe le socle, mais Overleaf ne crée
aucun compte de lui-même (0.15 § 7, seconde barrière, voulue : les
compilations touchent au démon Docker). Option retenue (B) : **les deux
barrières restent** ; le compte Overleaf de l'élève est créé d'avance, comme
ceux des professeurs l'ont été, et seul le geste de sisadmin@ le fait naître.

**Comment.**

1. *Paramètres › Overleaf* : sisadmin@ ouvre l'accès, comme aujourd'hui.
2. Une tâche de la machine, chaque minute, voit l'élève dont le compte
   Overleaf manque, le crée (sans mot de passe : Overleaf le rattache à
   l'élève par son adresse à la première connexion), puis le dit au socle.
3. Le socle envoie alors le courrier à l'élève, au nom de sisadmin@ :
   l'atelier, *Se connecter*, son compte du centre.
4. L'écran montre, pour chaque élève, *en attente* ou la date du courrier ;
   *Renvoyer* renvoie le courrier.

Retirer l'accès ferme la porte (le socle refuse) ; le compte Overleaf et
ses projets restent (0.07.1).

| lot | | ce qui se montre |
| --- | --- | --- |
| 3 | le courrier | sa rédaction, *Renvoyer*, l'état à l'écran |
| 4 | le compte d'avance | la tâche de la machine, le compte créé, le courrier qui suit ; un élève de recette entre dans l'atelier |

## Clôture

**Clos le 7 nov. 2026, sans recette.** Ce qui restait (« constater l'entrée de l'élève dans l'atelier ») était une recette ; Sadik la lève : le code est en ligne depuis, et l'usage en tient lieu.
