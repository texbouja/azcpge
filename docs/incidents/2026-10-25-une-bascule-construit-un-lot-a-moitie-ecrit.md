# 25 oct. 2026 — une bascule construit un lot à moitié écrit

## Ce qui est tombé

Rien, vu de l'utilisateur : la construction de l'image a échoué, et le
conteneur en ligne est resté celui d'avant. Mais deux lots commités et
prêts (0.03.3, lots 2 et 3) ne sont pas partis, et la bascule a dû être
refaite.

## La chronologie

- 25 oct. : lots 2 et 3 commités, arbre propre ; l'agent lance
  `scripts/bascule.sh` en tmux détaché.
- Pendant la construction, l'agent poursuit le lot 5 dans le même arbre :
  `lib/sis/simulations.ts` et `components/sis/calendrier-des-simulations.tsx`
  sont modifiés, le second à mi-chemin (un appel à `envoyer` posé avant le
  hook qui le fournit).
- `COPY . .` du `Dockerfile` copie cet état ; `next build` s'arrête au
  typecheck : `Cannot find name 'envoyer'`.
- La bascule s'arrête avant le `compose up` : santé inchangée (200), version
  en ligne inchangée.
- Le lot 5 achevé et commité, l'arbre propre, la bascule est relancée.

## Le diagnostic

L'erreur nommait un fichier que les commits basculés ne touchaient pas :
c'était donc l'arbre, non les commits, que la construction avait lu. Le
journal de la bascule le confirme (`COPY . .` à 1,2 s, après les
modifications).

## La cause

`scripts/bascule.sh` construit **l'arbre de travail**, pas un commit. Tout
ce qui s'y écrit pendant la construction peut partir dans l'image — à moitié
écrit. La règle était connue (mémoire de l'agent : « rien du lot suivant dans
l'arbre pendant une bascule ») ; l'agent ne l'a pas appliquée.

## Ce qu'on a fait

- Lot 5 achevé, vérifié (typecheck, lint, tests), commité ; arbre propre.
- Bascule relancée, sans rien écrire dans l'arbre avant sa fin.

## Ce qui reste ouvert

Le cas d'un code à moitié écrit **qui compile** n'aurait pas été arrêté : il
serait parti en ligne. La garde n'est que la discipline — attendre la fin de
la bascule avant d'écrire dans l'arbre, ou travailler dans un autre arbre
(`git worktree`) pendant qu'elle tourne.
