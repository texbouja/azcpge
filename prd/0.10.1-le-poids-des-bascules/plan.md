# 0.10.1 — Le poids des bascules

**Chantier d'exploitation, hors développement** : ouvre la dizaine de l'infrastructure (`0.10`, dont le plan a été effacé)
(l'infrastructure), qui n'avait pas prévu ce que chaque bascule laisse
derrière elle. Point de départ : `docs/incidents/2026-09-28-le-disque-se-remplit-a-chaque-bascule.md`.

**Écrit pour le modèle qui exécute.** Lire d'abord `AGENTS.md` (bascule,
utilisateur `deploy`, secrets), puis l'incident, puis ce plan.

## 1. Le constat (28 sept.)

| poste | taille | récupérable |
| --- | --- | --- |
| cache de construction Docker | 96,9 Go | 95,2 Go |
| images (57 `<none>` de l'application) | 31,1 Go | 14,8 Go |
| dépôt de travail, caches d'outils, journaux | < 15 Go | à mesurer |
| données (base, courrier, fichiers) | < 1 Go | — |

Rythme : ~1,6 Go et une image par bascule ; jusqu'à trente bascules par
jour de développement.

## 2. Ce qu'on veut

- **Une bascule ne laisse rien** qu'elle n'utilise : `latest` et `prev`,
  et un cache de construction **borné**.
- **Aucune donnée de la base ne passe par une construction.** Les
  sauvegardes vivent hors de l'arbre de travail, avec une rotation.
- **Le disque prévient** avant d'être plein.
- **La production ne partage pas son disque avec le développement** — ou,
  si elle le partage, dans des limites écrites.

## 3. Comment (à mesurer d'abord, lot par lot)

1. **L'urgence** — `.dockerignore` exclut `.build/sauvegardes-sis/` (et tout
   ce qui n'est pas le binaire `typst`) ; puis le cache qui contient les
   sauvegardes se purge (`docker builder prune`), et les 57 images
   orphelines s'effacent. **Destructif : sur accord de Sadik, lot à part.**
2. **La bascule fait son ménage** — après une bascule saine, supprimer
   l'ancienne `prev` devenue orpheline, et élaguer le cache au-delà d'un
   plafond (`docker builder prune --keep-storage`). Le rollback n'a jamais
   besoin que de `prev`.
3. **Un cache qui se réutilise** — montages de cache BuildKit pour `npm` et
   `.next/cache` (`RUN --mount=type=cache`), mesurés : taille par bascule
   avant, après, et durée de construction.
4. **Les sauvegardes hors de l'arbre** — `scripts/migrer-sis.mjs` écrit dans
   un dossier d'exploitation (hors dépôt, droits restreints), avec rotation
   (garder les N dernières et une par semaine). Les 67 existantes y passent.
5. **L'alerte** — un contrôle du disque (seuils, par exemple 75 % et 85 %)
   qui prévient par courrier, par le porteur de notifications du socle.
6. **Le fond** — développement et production sur la même machine : où
   construire (ici, une autre machine, un registre), et ce que coûte chaque
   voie. Présenté à Sadik ; rien ne se construit avant sa réponse.

## 4. Ce qu'on ne fait pas

- On ne touche ni aux volumes de données, ni à la base, ni à Stalwart.
- On ne réduit pas le rythme des bascules : une étape livrée reste une
  bascule. C'est le ménage qui suit.

## 5. À trancher

1. L'accord pour la purge du lot 1 (destructive).
2. Le plafond du cache de construction (proposé : 10 Go).
3. Le lieu et la rotation des sauvegardes.
4. Le fond (§ 3.6).
