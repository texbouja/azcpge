# 2026-09-28 — Le disque se remplit à chaque bascule

**Pas encore une panne : une pente.** Rien n'est tombé ; au rythme observé,
le disque l'aurait fait en quelques jours, et une machine de production qui
héberge aussi le développement tombe avec lui.

| | |
| --- | --- |
| Service touché | aucun, encore — la machine entière est exposée |
| Constaté | le 28 sept., par l'exploitant : 143 Go occupés, **+13 Go en quelques heures** |
| Cause | chaque bascule laisse une image et ~1,6 Go de cache de construction, jamais repris |
| Aggravant | les sauvegardes de la base SIS entrent dans le contexte de chaque construction |
| Données perdues | aucune |

---

## 1. Ce qui se voyait

Le disque de 193 Go en portait 143, et l'occupation montait à vue pendant
une journée de développement. Aucun service ne se plaignait.

## 2. Le diagnostic

L'hypothèse naturelle — les données (base, courrier, fichiers) ou les
journaux — ne tenait pas : **ils pèsent ensemble moins d'1 Go.** Le dépôt
de travail pèse 1,7 Go, les caches d'outils quelques Go.

`docker system df` (sous `deploy`) a tranché :

```
Images          70   actives 6    31,1 Go   récupérables 14,8 Go
Build Cache     605  actifs 9     96,9 Go   récupérables 95,2 Go
```

**128 Go sur 143 sont de Docker, et presque tout est orphelin.**

- **57 images `<none>`** de 502 Mo, une par bascule : `scripts/bascule.sh`
  renomme l'image courante `azcpge:prev` avant de construire ; l'ancienne
  `prev` perd son nom **sans être supprimée**. Le rollback n'en a jamais
  besoin : il ne sait revenir qu'à `prev`.
- **Le cache de construction** croît d'environ 1,6 Go par bascule (97 Go
  pour ~59 constructions) : la couche `next build` et le contexte copié
  (`COPY . .`) changent à chaque fois. **Rien ne l'élague, jamais.**
- Le rythme suit celui du développement : 9 bascules le 25, 9 le 26, **30
  le 27**. Une bascule par étape livrée, c'est la règle du dépôt — et c'est
  bien ainsi ; c'est le ménage qui manquait.

## 3. L'aggravant : des données personnelles dans le cache

`.dockerignore` n'exclut pas `.build/`, parce que l'image en tire le binaire
`typst`. Mais `.build/` porte aussi `sauvegardes-sis/`, où le script de
migration dépose **ses sauvegardes de la base** (67 fichiers, 65 Mo).

L'étage de construction fait `COPY . .` : **chaque construction recopie
toutes les sauvegardes de la base — noms, notes, absences des élèves — dans
une couche du cache**, en clair. Vérifié : elles n'entrent pas dans l'image
finale (`/app/.build` n'existe pas dans `azcpge:latest`). Mais le cache les
garde, et une sauvegarde de la machine ou un `docker save` distrait les
emporterait.

C'est exactement ce que `AGENTS.md` prévient pour les secrets : *un fichier
posé à côté du code finit par être copié avec lui.* Les sauvegardes de la
base n'ont pas été traitées comme des secrets ; elles devaient l'être.

## 4. Ce qui a été fait

Rien encore sur le disque : élaguer le cache et les images est destructif,
et la stratégie se décide dans un chantier (`prd/0.10.1-le-poids-des-bascules`).

## 5. La part de l'agent

- Le script de migration écrit ses sauvegardes **dans l'arbre de travail**
  (`.build/sauvegardes-sis/`), par défaut, depuis le chantier qui l'a posé.
- ~60 bascules en quatre jours sans regarder une seule fois ce qu'elles
  laissaient derrière elles : les règles du dépôt disent « une commande »,
  aucune ne disait « et ce qu'elle laisse ».

## 6. Ce qui reste ouvert

1. Retirer les sauvegardes du contexte de construction, puis purger le cache
   qui les contient.
2. Un ménage **dans la bascule elle-même** : les images orphelines, et un
   cache borné.
3. Un cache de construction qui se **réutilise** au lieu de se multiplier.
4. Les sauvegardes hors de l'arbre de travail, avec une rotation.
5. Une alerte de disque, avant qu'il ne soit plein.
6. La question de fond : développer et construire sur la machine qui
   portera la production.
