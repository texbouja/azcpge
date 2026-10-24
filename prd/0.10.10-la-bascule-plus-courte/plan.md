# 0.10.10 — La bascule plus courte

> « La bascule prend plus de temps qu'auparavant. » — Sadik, 25 oct. 2026

## 1. Relevé (25 oct.)

Une seule image se reconstruit : `azcpge:latest`. La bascule dure 8 à
9 minutes :

| étape | durée |
| --- | --- |
| typecheck, lint | ~40 s |
| tests (502 fichiers) | ~195 s — dont 320 s cumulées à monter jsdom, fichier par fichier |
| `next build` | ~210 s — repart de zéro, et refait le typecheck (~70 s) |
| reste | ~30 s |

Rien n'a changé dans le script : la suite a grossi (~300 fichiers fin
septembre), et le code avec elle.

## 2. Ce qu'on fait — trois changements, un commit chacun

| | changement | fichier | gain attendu |
| --- | --- | --- | --- |
| A | le cache de compilation de Next survit d'une construction à l'autre (cache BuildKit sur `.next/cache`) | `Dockerfile` | `next build` ne recompile que ce qui a changé |
| B | `next build` ne refait pas le typecheck **quand la bascule l'a fait** (`--build-arg TYPES_VERIFIES=1`) ; sans l'argument — un centre qui construit l'image à la main —, il le fait | `Dockerfile`, `next.config.ts`, `scripts/bascule.sh` | ~70 s |
| C | les tests de `lib/__tests__` tournent sans jsdom, sauf ceux qui touchent au navigateur (liste dans `vitest.config.ts`) ; composants, hooks, stores gardent jsdom | `vitest.config.ts` | ~2 min |

Aucune porte n'est retirée : le typecheck, le lint et les tests passent
toujours avant que l'image parte — depuis le lot 3, ceux que touchent les
changements.

## 2 bis. Les tests que touchent les changements (lot 3)

Sadik, 25 oct., après une erreur que la suite n'avait pas vue : « À refaire
des tests déjà faits, sur du code qui n'a pas été touché, voilà ce que j'en
pense. »

La bascule note le commit qu'elle met en ligne (`commit-en-ligne`, dans
l'état de `deploy`). La suivante ne lance que les tests des fichiers
modifiés depuis — engagés ou non —, en suivant leurs imports (`vitest
--changed`) ; une modification de la configuration de vitest ou des
dépendances relance tout. Sans commit noté, ou avec `--tout`, la suite
entière. Un retour arrière rétablit le commit précédent.

Ce lot ne prend pas une erreur que la base refuserait : les tests de route
simulent la base. Une base réelle pour les routes qui écrivent est une
autre affaire, proposée et non retenue pour l'instant.

## 3. Revenir en arrière

Chaque changement se défait seul, par son commit (`git log --grep
"Chantier: 0.10.10"` les donne) :

```sh
git revert <commit A>   # le cache de next build
git revert <commit B>   # le typecheck refait dans next build
git revert <commit C>   # jsdom pour tous les tests
scripts/bascule.sh      # sous deploy, en tmux (AGENTS.md)
```

Sans revert :

- **A** — si une construction sort une image incohérente (cache corrompu),
  vider le cache de construction sous `deploy` :
  `docker builder prune --filter type=exec.cachemount -f`, puis rebasculer.
  Jamais `system prune --volumes` (AGENTS.md).
- **B** — retirer `--build-arg TYPES_VERIFIES=1` de `scripts/bascule.sh`
  suffit : le typecheck revient dans `next build`.
- **Lot 3** — `scripts/bascule.sh --tout` relance la suite entière ; pour y
  revenir à chaque fois, défaire le commit du lot 3.
- **C** — un test de `lib/` qui a besoin du navigateur échoue en Node
  (`document is not defined`, `window is not defined`) : ajouter son nom à
  `DOM_DANS_LIB` dans `vitest.config.ts`.

## 4. Les lots

| lot | |
| --- | --- |
| 1 | A, B, C ; mesure avant / après |
| 2 | bascule |
| 3 | la bascule ne lance que les tests que touchent les changements depuis le commit en ligne ; `--tout`, la suite entière (Sadik, 25 oct.) |
