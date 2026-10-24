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

Aucune porte n'est retirée : le typecheck, le lint et toute la suite
passent toujours avant que l'image parte.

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
- **C** — un test de `lib/` qui a besoin du navigateur échoue en Node
  (`document is not defined`, `window is not defined`) : ajouter son nom à
  `DOM_DANS_LIB` dans `vitest.config.ts`.

## 4. Les lots

| lot | |
| --- | --- |
| 1 | A, B, C ; mesure avant / après |
| 2 | bascule |
