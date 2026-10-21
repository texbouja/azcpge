# 21 oct. 2026 — la sauvegarde de la nuit ne part plus entière

## Ce qui est tombé

Chaque nuit depuis le 17 octobre, l'alerte « Sauvegarde de la nuit :
échec » sonne : d'abord sur « la copie hors de la machine », puis sur
« Overleaf ». Les données d'Overleaf partent au loin chaque nuit, mais la
base et Stalwart n'y sont plus envoyés depuis la nuit du 17 : quatre
nuits (18 au 21) restent sur la machine, inachevées (`<nuit>.encours`).

## La chronologie

- 16 oct., soir : une session d'agent lance à la main des commandes
  `restic` en lecture (`snapshots`, `stats`) sur le dépôt distant. L'une
  d'elles est interrompue avant d'avoir rendu son verrou.
- Nuit du 17 : l'étape « la copie hors de la machine » échoue.
- Nuits du 18 au 21 : l'étape « Overleaf » échoue, et le script s'arrête
  avant la base, le manifeste et la copie de la nuit.
- 21 oct., 2 h 40 : le verrou est retiré, la nuit relancée ; elle part
  entière.

## Le diagnostic

- Le journal de la tâche ne dit que `✗ Overleaf` : `restic` y tourne en
  `--quiet`, et son message n'apparaît pas.
- Les deux étapes en échec appellent `garder`, c'est-à-dire
  `restic forget`. Le journal montre `backup` exécuté, puis un seul
  `forget` sur les deux : c'est le premier qui échoue.
- `restic forget --dry-run`, rejoué à la main, répond : « repository is
  already locked … lock was created at 2026-10-16 17:12:51 ». Un `backup`
  se contente d'un verrou partagé et passe malgré le verrou orphelin ; un
  `forget` exige le dépôt pour lui seul et échoue.

## La cause

Une commande `restic` interrompue laisse son verrou dans le dépôt
distant. Restic ne peut pas savoir que son auteur est mort : il tournait
dans un conteneur éphémère, sous un autre nom d'hôte. Le verrou reste
jusqu'à un `restic unlock`.

## Ce qu'on a fait

- `restic unlock`, qui ne retire que les verrous orphelins, puis
  `systemctl --user start azcpge-sauvegarde.service` : la nuit du 21 est
  partie entière, et la garde distante a fait son ménage.

## Ce qui reste ouvert

- Corrigé le jour même : `garder` et `verifier` lancent `restic unlock`
  d'abord. Il ne retire qu'un verrou qui n'a pas été rafraîchi depuis plus
  de 30 minutes : un restic vivant n'est jamais dépossédé, un verrou
  orphelin récent bloque encore une nuit. L'alerte porte désormais la ligne
  d'erreur de restic, sans adresse.
- Les alertes « Certificat illisible » du 19 oct. venaient d'une coupure
  DNS d'un instant ; la veille des certificats relit après 15 s, et dit
  « Nom non résolu » quand c'est le DNS.
- Les nuits inachevées du 18 au 20 ont été achevées le 21 : un manifeste
  (« partielle : socle.tar absent »), l'envoi au loin à leur date avec
  l'étiquette `partielle`, la vérification de la copie fichier par fichier
  (empreintes de la base et de Stalwart relues au loin), puis leur nom de
  nuit sur la machine. Rien n'a été effacé ; la garde ordinaire les prend
  en charge. Il ne leur manque que les réglages du socle, qu'aucune nuit
  ne peut plus reconstituer.
