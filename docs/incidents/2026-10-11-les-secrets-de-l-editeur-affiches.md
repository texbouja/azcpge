# 2026-10-11 — Les secrets de l'éditeur affichés en clair

**L'agent a affiché la configuration entière d'OnlyOffice dans sa
conversation**, en cherchant un réglage : le secret JWT de l'éditeur et sa
clé privée de signature WOPI y sont passés en clair.

| | |
| --- | --- |
| Service touché | aucun |
| Exposition | la conversation de l'agent ; ni le dépôt, ni un journal, ni un fichier |
| Cause | `cat` de `/etc/onlyoffice/documentserver/local.json`, qui porte les secrets que le démarrage y écrit |
| Données perdues | aucune |

---

## 1. Ce qui s'est passé

Pour vérifier l'état des métriques, l'agent a lu `local.json` en entier.
L'image y recopie au démarrage le secret JWT (pris dans l'environnement) et
la clé privée WOPI. L'agent l'a vu à la lecture, l'a dit aussitôt à
l'exploitant, et a lu la suite clé par clé.

## 2. Ce qui a été fait

- **Le secret JWT** : neuf, tiré au hasard, dans le coffre.
- **La clé WOPI** : elle ne vit pas dans l'image, mais dans
  `/var/www/onlyoffice/Data`, générée au premier démarrage si elle manque.
  Ce dossier est un **volume anonyme**, que Compose **garde** à la
  recréation du conteneur : recréer ne suffisait pas (l'ancienne clé était
  toujours là, vérifié). Le dossier est devenu un volume nommé, neuf : la
  clé s'est régénérée.
- Vérifié après coup : aucun des anciens secrets dans la configuration en
  service.

## 3. Ce qu'on en retient

- **Lire une configuration par clé** (`jq`, `grep` d'un nom), jamais en
  entier : une image y recopie ses secrets.
- **Un volume anonyme survit à la recréation** : ce qu'une image génère à
  son premier démarrage (une clé) ne se renouvelle pas en recréant. Le
  nommer, pour savoir où il vit.

## 4. La part de l'agent

Entière : une lecture distraite d'un fichier dont le contenu n'avait pas
été vérifié d'abord.

## 5. Ce qui reste ouvert

1. Effacer l'ancien volume anonyme, qui porte encore l'ancienne clé — par
   l'exploitant.
