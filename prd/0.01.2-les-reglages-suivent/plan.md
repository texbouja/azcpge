# 0.01.2 — Les réglages suivent

Les *Paramètres* d'un compte se gardent dans le navigateur et sur le
serveur : à chaque connexion, la copie du serveur revient. Le relevé du
16 oct. 2026 a trouvé quatre façons dont un réglage choisi se perd ou
revient en arrière. Sadik : corriger les quatre.

## Ce qui se perd aujourd'hui

1. **Un vieil onglet efface les choix récents.** Chaque onglet garde sa
   copie des réglages et du thème, et ne sait rien des autres. Le jour où il
   change quoi que ce soit, il réécrit toute sa copie — dans le navigateur
   et sur le serveur.
2. **Un réglage changé juste avant de fermer l'onglet** (moins de deux
   secondes) n'arrive jamais au serveur.
3. **L'interrupteur « synchroniser », éteint, ne protège rien** : la copie
   du serveur revient quand même à chaque chargement, et un changement de
   thème ou de langue l'envoie encore.
4. **Un enregistrement refusé par le serveur éteint la synchronisation sans
   rien dire** : les changements suivants restent sur l'appareil, puis
   reviennent en arrière à la connexion suivante.

## Ce qui change

| Lot | Ce que voit l'utilisateur |
| --- | --- |
| 1 — les onglets se suivent | un réglage ou un thème choisi dans un onglet vaut aussitôt dans les autres ; aucun ne le défait plus |
| 2 — rien ne se perd en partant | un changement fait juste avant de fermer arrive au serveur |
| 3 — l'interrupteur tient | éteint, rien ne part et rien ne revient ; rallumé sur un autre appareil, celui-ci le suit |
| 4 — le refus se dit | un enregistrement refusé se signale, une fois ; en mode assistance (lecture seule), rien ne se signale |

## Ce qu'on ne fait pas

- **Les treize réglages propres à l'appareil** (le thème choisi, les modèles
  de noms de téléchargement…) restent propres à l'appareil : Sadik ne les a
  pas retenus.
- Les **modèles de messages**, qui ont leur propre règle de fusion, ne
  changent pas.

## État — livré le 16 oct. 2026

Les quatre lots sont en ligne (418b6e12, 3510dd3c, c206acd6, 95aa1b63).
Éprouvé sur le site, deux onglets : celui qui reste ouvert prend le thème
choisi dans l'autre, et ne le défait plus ; la page de connexion suivante
s'ouvre sur ce thème.
