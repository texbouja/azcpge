# 0.70.4 — JupyterLite construit à part

Sadik, 23 oct. 2026 : la bascule reconstruit JupyterLite alors que son code
n'a pas changé — et la première bascule du jour en devient lente. Aligner sa
construction sur le reste du système, Overleaf (overleaf-cep) notamment.

## Ce qui se passe

Depuis 0.70 (19 oct.), `bascule.sh` construit `jupyterlite:latest` à chaque
bascule, en comptant sur le cache de Docker. Trois choses s'y opposent :

- **Compose ne recrée pas le conteneur** quand le contenu est le même : il
  garde l'image d'avant, que plus aucune étiquette ne nomme ;
- **la purge efface donc l'étiquette neuve** — aucune image n'emploie
  `jupyterlite:latest`, et sa date de création, reprise du cache, a plus de
  24 heures ;
- **le cache de construction ne vit que 24 heures** : la première bascule
  du jour reconstruit tout, Pyodide et ses paquets retéléchargés.

Rien n'est perdu — ce que sert le conteneur est identique au dépôt —, mais
chaque bascule paie une construction qui ne sert à rien.

**Le même défaut emporte `azcpge:prev`** : la purge juge son âge à sa
construction, non au jour où elle devient `prev`. La première bascule du
22 oct. l'a effacée aussitôt, contre `AGENTS.md` (« `azcpge:prev` vit
24 heures »).

## Le modèle du reste du système

- **Overleaf** : image construite localement, par une commande explicite ;
  « toute montée de version est une reconstruction » ; la bascule du socle
  n'y touche pas.
- **Le relais de notifications** : `relai-push:d4f34c0`, construit à part,
  **épinglé** dans le compose par une étiquette qui dit sa version ; la
  bascule le lance, elle ne le construit pas.

## Tranché (Sadik, 23 oct.)

JupyterLite suit ce modèle : **construit à part, épinglé, lancé par la
bascule**.

## Ce qui en découle

- `scripts/construire-jupyterlite.sh` construit l'image, nommée
  `jupyterlite:<commit>` — le dernier commit qui touche ses sources
  (`jupyterlite/`, les polices et leurs `@font-face`). Il refuse des sources
  non commitées : l'étiquette dit ce qu'il y a dedans.
- Le compose nomme cette étiquette, sans `build` ; `pull_policy: never`
  pour les images construites ici, qu'aucun registre ne doit fournir à leur
  place.
- La bascule ne construit plus JupyterLite ; elle vérifie que les images du
  compose existent, et s'arrête sinon, en disant laquelle construire.
- La purge garde `azcpge:prev` 24 heures **depuis la bascule** qui l'a
  posée.

## Les lots

| lot | | |
| --- | --- | --- |
| 1 | construit à part | le script ; le compose épinglé, `pull_policy: never` ; la bascule sans construction, qui vérifie ses images |
| 2 | `prev` garde ses 24 heures | la bascule note l'heure ; la purge la lit |
| 3 | la mise en place | construire l'image épinglée, basculer ; le conteneur la prend, sert le même site, et la purge la garde |

## Ce qu'on ne fait pas

- Déplacer JupyterLite hors du compose du socle, comme Overleaf : il sert
  les cellules du LMS et vit avec lui ; le relais montre qu'on peut être
  dans le compose sans être construit par la bascule.
