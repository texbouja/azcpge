# 0.04.15 — La dispense reprend une matière

Sadik, 10 déc. 2026 : « ETR c'est pour étranger, Mission c'est pour les
élèves marocains qui ont été dans des missions françaises au lycée et sont
donc dispensés de l'arabe. La règle est commune : on garde le dispensé dans
les notes, mais la moyenne de la CAT est une reprise de leur moyenne de
l'anglais, la deuxième langue vivante. »

## Ce qui était

0.04.12 : la matière dispensée sortait de la moyenne générale de l'élève —
ni au numérateur, ni au dénominateur. Le bulletin la disait « Dispensé ».

## Ce qu'on fait

- **Une règle du centre**, dans sa configuration : `reprises_de_dispense`,
  des paires `matière dispensée:matière reprise` séparées par des virgules
  (az : `culture_arabe_et_traduction:anglais`). Vide, la dispense garde la
  règle de 0.04.12.
- **La moyenne de la matière dispensée est celle de la matière reprise**,
  sur la même période et les mêmes épreuves (trimestre au conseil, épreuves
  rendues pour l'élève). Elle entre dans la moyenne générale avec le
  coefficient de la matière dispensée.
- **Elle ne juge pas la matière dispensée** : ni dans la moyenne, le
  minimum, le maximum de la classe, ni au rang de la matière. L'élève n'en
  a pas composé les épreuves.
- **Partout où se calcule une moyenne générale** : le conseil et son
  classeur, le bulletin, *Relevés de l'écrit* et son export, la fiche de
  l'élève, *Ma fiche*, les rangs globaux.
- Le bulletin dit « Dispensé · Anglais » sur la ligne de la matière, avec la
  moyenne reprise ; l'écran du conseil montre la moyenne, la reprise en
  `title`.
- Les épreuves de la matière ne l'attendent toujours pas (0.04.12) : la
  reprise ne touche que les moyennes.

## Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — **la reprise** | la clé de configuration ; la règle au conseil, au bulletin, aux relevés, aux fiches et aux rangs |
| 2 — **az** | la clé posée ; la dispense de CAT de HANI Ibrahim (« MISSION ») ; relevé des moyennes générales des deux dispensés |
