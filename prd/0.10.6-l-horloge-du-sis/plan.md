# 0.10.6 — L'horloge du SIS

Sadik, 7 oct. 2026 : le recours aux minuteries de la machine est-il
remplaçable par une horloge du SIS — notamment pour ce qui n'a pas
d'existence propre dans le calendrier de la plateforme, comme figer le
programme de colle ?

Suite de 0.10.5 (*l'exploitation*), qui a posé une minuterie systemd par
tâche.

## Trois sortes de tâches

1. **Une échéance qui ne fait que changer un état** — figer, verrouiller,
   expirer, passer en retard. **Aucune horloge** : une règle, évaluée à la
   lecture et à l'écriture, avec l'heure murale du centre. Rien ne doit
   « se passer » à minuit ; rien ne peut être manqué, ni passé deux fois.
   C'est déjà la forme de la tenue validée d'une colle (clôture, ou 24 h)
   et des statuts de *Mes tâches* (0.29.1).
2. **Une action que personne ne déclenche** — la copie des rôles dans
   Stalwart, les plafonds. **L'agenda vit dans le SIS** ; la machine ne
   garde qu'**un métronome**, `azcpge-horloge`, toutes les cinq minutes,
   qui frappe à `/api/taches/horloge`. Le SIS y décide, à l'heure du
   centre, ce qui est échu, et rattrape ce qu'il a manqué.
3. **Ce qui touche la machine** — la sauvegarde de la nuit (elle arrête
   Stalwart), les veilles (disque, certificats, Stalwart), l'épreuve de la
   restauration, la purge des images. **Restent des minuteries systemd** :
   elles demandent Docker ou l'hôte, et une veille ne vit pas dans ce
   qu'elle veille.

## Pourquoi un métronome, et pas une horloge dans le processus

Un `setInterval` lancé par `instrumentation.ts` s'arrête à chaque bascule
(un passage manqué ou doublé pendant le redémarrage) et meurt sans bruit
avec l'application. Le métronome garde l'alerte de 0.10.5 : un passage en
échec sonne sur le téléphone (`azcpge-echec@`).

Ce que l'horloge apporte sur une minuterie par tâche :

- **le fuseau du centre** : `OnCalendar` lit l'heure de la machine — ce que
  la règle des heures interdit ; l'agenda du SIS se lit en heure murale du
  centre ;
- **le rattrapage** : une tâche échue pendant une panne passe au battement
  suivant, une seule fois ;
- **un seul passage à la fois** : un verrou d'avis PostgreSQL.

## L'horloge (lots 1 et 2)

- **L'agenda** se déclare dans le code (`lib/horloge/agenda.ts`), versionné
  avec lui : une tâche, une heure murale quotidienne.
- **Les passages** se gardent en base (`horloge_passages`) : la tâche,
  l'instant du dernier passage, son issue. Un passage en échec compte comme
  passé — il sonne une fois, pas toutes les cinq minutes ; il repasse à
  son heure suivante, ou à la main.
- **La décision est pure** : une tâche est échue si sa dernière occurrence
  murale est passée et que son dernier passage la précède.
- À blanc (sans `--pour-de-vrai`), l'horloge dit ce qu'elle ferait et
  n'écrit aucun passage.
- Les tâches restent appelables une à une (`tache-du-socle.sh roles`).

**Bascule, pas coexistence** : la minuterie `azcpge-horloge` s'allume dans
le même passage où `azcpge-roles` et `azcpge-plafonds` s'éteignent.

## Le programme figé (lot 3)

Arbitré (Sadik, 7 oct.) : **le lundi 0 h de sa semaine, heure du centre,
le programme se fige** — plus de modification. **Un programme jamais publié
peut encore l'être** : mieux vaut tard qu'une semaine sans programme.

Règle évaluée au serveur (refus `programme_fige`, 409) et rendue à l'écran
(le programme se lit sans s'éditer).

## Lots

| lot | |
| --- | --- |
| 1 | l'horloge : l'agenda, la décision, les passages, la route |
| 2 | le métronome : `roles` et `plafonds` dans l'agenda, une minuterie pour deux |
| 3 | le programme figé |
