# 0.10.2 — La séparation dev/prod

**Chantier d'exploitation**, dans la dizaine de l'infrastructure, suite de
`0.10.1` (le poids des bascules), dont il reprend le lot 6. Le plan de
`0.10` (Forgejo sur la machine de production), qui mettait de l'ordre sans
rien séparer, a été effacé le 28 sept. 2026 (journal).

**Écrit pour le modèle qui exécute.** Lire d'abord `AGENTS.md`, l'incident
du 28 sept. (`docs/incidents/`), le journal de `0.10.1`, puis ce plan.

## 1. Pourquoi

Aujourd'hui, une seule machine développe, construit, teste et sert. Les
essais « sur application » se font **contre la production** : le vrai
Stalwart, la vraie base et ses élèves ; les comptes jetables naissent dans le
vrai annuaire. Et chaque construction pèse sur le disque qui porte les
données (128 Go en quatre jours, avant 0.10.1).

## 2. La méthode (celle de partout)

1. **Deux environnements** : le poste de développement de Sadik (ThinkPad
   P1 Gen 3, i7 10ᵉ génération, 32 Go, **Ubuntu 24.04 LTS**), et le VPS de
   production, sous la même version.
2. **Construire une fois** : une image, étiquetée, dans un registre.
3. **Promouvoir la même image** : ce qui a été éprouvé en essai est
   exactement ce qui s'installe — jamais une reconstruction.
4. **La production ne construit jamais** : elle tire, démarre, vérifie.

## 3. La cible

| | poste de dev (Ubuntu 24.04) | production (VPS, Ubuntu 24.04) |
| --- | --- | --- |
| dépôt | l'arbre de travail, l'agent (Claude Code) | une copie d'exploitation à l'étiquette installée, sans `node_modules` |
| construire | `docker buildx`, natif x86_64 | jamais |
| essayer | un environnement d'essai : Stalwart v0.16.19, PostgreSQL 16, le socle — **données fictives** | jamais contre la production |
| registre | pousse par un tunnel SSH | `registry:2` sur `127.0.0.1`, volume nommé, élagué |
| installer | — | `installer.sh <étiquette>` : sauvegarde, tirage, démarrage, santé, retour à l'étiquette précédente |
| secrets | aucun de production | `/opt/secrets`, inchangé |

**Les migrations voyagent avec l'image** : `scripts/migrer-sis.mjs` et
`db/migrations` entrent dans l'image, et s'exécutent sur la production par
`docker run --rm` de l'étiquette installée. Une version de l'application
porte les migrations qu'elle attend. Même voie pour les scripts Node
ponctuels (`reprendre-*`, `poser-*`).

**Le poste de dev s'éteint sans rien couper** : la production tourne seule.

## 4. Le poste, sous la version de la production

**Ubuntu 24.04 LTS, comme le VPS** (Sadik, 28 sept.) : mêmes paquets
Docker, même `apt`, même `/bin/sh` (`dash`) — un script d'exploitation
éprouvé au poste l'est pour la production. Playwright y est pris en charge
officiellement. Mises à jour de sécurité jusqu'en 2029, sans version qui
bouge sous le pied.

- **Node épinglé** par `mise` sur la version de l'image (Node 24).
- **Docker du dépôt officiel** de Docker (comme le VPS : 29.x, Compose 5.x),
  pas le paquet `docker.io` de la distribution.
- La carte NVIDIA de la P1 : pilote propriétaire, à l'installation.
- Les poses système du poste sont de Sadik (sa machine, son `root`) ;
  l'agent prépare les commandes exactes.

## 5. Ce qui change dans les règles

La règle d'or d'`AGENTS.md` — « pas de registry, tout est une machine et une
commande » — devient : **une machine qui construit, une qui exécute, une
commande de chaque côté** (`publier.sh` au poste, `installer.sh` en
production). C'est un arbitrage : Sadik le prend, `AGENTS.md` le porte.

## 6. Ce qu'on ne fait pas

- Pas d'hébergement Next.js spécialisé (Vercel, hébergement mutualisé
  Node) : écarté au journal — minuteur, disque, base privée, `typst`,
  données personnelles hors du Maroc.
- Forgejo n'est pas requis ; il peut venir ensuite **sur le poste de dev**,
  sans rien changer à la production.
- On ne copie pas la base réelle dans l'environnement d'essai, même
  anonymisée : les données fictives suffisent et ne fuient pas.

## 7. À trancher

1. La règle d'or réécrite (§ 5).
2. L'accès SSH du poste à la production (compte, clé) pour le tunnel du
   registre et `installer.sh`.
3. Le jeu de données fictives : un centre type (classes, élèves,
   professeurs, emploi du temps, colles) généré par script.
4. Le moment de la bascule de méthode : après laquelle l'agent ne travaille
   plus sur le VPS.

## 8. Reçu de 0.10.3 — la copie hors de la machine (Sadik, 4 oct.)

La sauvegarde de la nuit tourne sur ce VPS depuis le 3 oct., et rien ne
quitte la machine. La copie hors de la machine se pose **avec la nouvelle
infrastructure**, dans ce chantier, et non avant : quatre décisions la
portent, reprises du plan 0.10.3 (§ 4) :

1. **où va la copie** — un stockage d'objets chez un tiers ; données
   d'élèves (loi 09-08) : même pays que la production, ou au Maroc ;
2. **la clé de chiffrement**, qui vit ailleurs que sur la machine qu'elle
   protège ;
3. **la garde** chez le tiers — celle de la machine (sept nuits, huit
   semaines, un an), ou une autre ;
4. **l'épreuve** — la restauration mensuelle, depuis la copie distante.

*Repris par 0.10.7 (Sadik, 10 oct.) : la copie hors de la machine se fait
dès maintenant, sur le stockage d'objets Contabo.*
