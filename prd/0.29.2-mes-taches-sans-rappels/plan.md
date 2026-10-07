# 0.29.2 — Mes tâches, sans rappels

Sadik, 7 oct. 2026 : *Mes tâches* devient le centre des rappels. Les
rappels par courrier étaient trop envahissants — des messages vite périmés
qui encombrent les boîtes. Tout ce que *Mes tâches* sait montrer cesse
d'être rappelé par courrier.

## Ce qui se tait

| rappel | minuterie | désormais |
| --- | --- | --- |
| l'appel | `azcpge-rappel-appel`, toutes les 5 min | la tâche *Appel*, en retard 30 min après le début |
| le cahier de textes | `azcpge-rappel-cahier`, le soir | la tâche *Cahier de textes*, en retard à 19 h |
| le programme de colle | `azcpge-rappel-programme`, le vendredi | la tâche *Programme de colle*, ouverte le vendredi 19 h |
| les rapports de colle | `azcpge-rappel-rapports`, le samedi | la tâche *Rapports*, en retard le samedi 14 h |

Les planches n'ont jamais eu de rappel.

## Ce qui reste

- **Les avis du programme de colle** (0.28, lot 5) : un courrier aux élèves
  et aux colleurs quand le programme paraît ou change. C'est une
  information, pas un rappel : aucune tâche ne la porte.
- Les tâches de nuit du socle (rôles, plafonds) et les veilles.

## Ce qui change

- Les quatre minuteries sont éteintes et déliées (sous `ubuntu`,
  `systemctl --user`) ; leurs unités quittent `exploitation/taches/`, pour
  qu'un `poser-les-taches.sh` ne les rallume pas.
- La route des tâches du socle ne connaît plus ces quatre noms ; leur code
  (règles, courriers, scripts d'avant 0.15) part avec elles.
- Les lectures de `lib/taches-dues/` ne servent plus que *Mes tâches* :
  elles perdent les options et les champs des rappels, et se nomment par ce
  qu'elles lisent.
- Les échéances, qui se lisaient dans des variables `RAPPEL_*` jamais
  posées, deviennent des constantes.

## Ce qui ne bouge pas

Les marques des rappels envoyés (`seances.rappel_appel_le`,
`cahier_rappels`, `colles_programmes_rappels`, `colles_rapports_rappels`)
restent en base : l'historique de ce qui est parti. Les retirer serait une
migration destructive, à décider à part.

## Lots

| lot | |
| --- | --- |
| 1 | les minuteries éteintes, le code des rappels retiré |
