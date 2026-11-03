# 0.20.9 — L'activité rouverte

**À discuter — rien n'est implémenté.** À passer avant 0.42.

Sadik, 3 nov. 2026 : « boujaida.sadik@ ne voit plus ses publications dans
*Mes cours*. L'activité *Devoir surveillé* ne montre plus MP, seulement
MPSI. »

## 1. Ce qui s'est passé

Rien n'est perdu ; ce n'est pas un effet des changements du jour.

- L'activité **MP** (nature `ds`, série *Devoirs* ; MP1, MP2, MP\* ;
  89 élèves ; formée le 10 oct.) portait **une fin au 2 nov.** Depuis le
  3, c'est une archive : elle a quitté *Devoirs*, qui ne garde que MPSI, et
  vit sous *Archives*.
- Ses deux publications, **DS 2 - Maths** et **DS 3 - Maths**, n'ont pas
  d'autre destinataire : elles sont des archives avec elle. À la première
  ouverture du LMS par leur auteur (3 nov., 08 h 02), leur partage est passé
  **en lecture pour tous, auteur compris** (`rabattreLesArchives`,
  0.20.1, lot 5) — c'est la règle : une archive se lit, ne s'écrit plus.
- C'est la seule activité de l'année passée sa fin ; ce sont les deux
  seules publications rabattues.

## 2. Ce qui manque

**Une archive ne se rouvre pas.**

1. L'écran ne le permet pas : le crayon ne paraît pas sur une carte
   d'archive (`lms-cohortes.tsx`, `!archives`) ; la période ne se corrige
   que par *Groupes* (SIS).
2. Repousser la fin ne rend rien : `partageArchiveLe` reste posé, les
   partages restent en lecture, et l'auteur ne peut plus modifier les
   pièces de DS 2 et DS 3 dans Stalwart, alors que le LMS l'y autoriserait.

## 3. La correction

1. **Le crayon sur une archive** — pour qui la modifie aujourd'hui (son
   auteur, la direction) ; la période seule s'y corrige.
2. **Rouvrir, c'est rendre le partage** : une fin repoussée au-delà
   d'aujourd'hui repose le partage de chaque publication de l'activité
   (`appliquerLePartage`) et efface `partageArchiveLe`.
3. **Le cas présent** : la fin de l'activité MP, à la date que dit Sadik,
   par l'écran une fois le point 1 en ligne.

## 4. Pour 0.42

`rabattreLesArchives` est un partage de plus qui porte une règle du LMS.
Dans le modèle de 0.42, « une archive se lit, ne s'écrit plus » se tient en
base, au socle ; il disparaît avec les partages.

## 5. La question

**La fin de l'activité MP** : jusqu'au 30 juin, ou une autre date ? Le
2 nov. semble une borne de période prise pour la fin de l'activité.
