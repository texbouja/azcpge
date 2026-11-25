# 0.04.12 — Les dispenses

Sadik, 25 nov. 2026 : « Certains centres de prépas au Maroc reçoivent des
élèves étrangers qui n'ont donc pas à passer les épreuves CAT. […] une
mention 'Dispensé' (comme 'Absent') qui fera que le calcul de la moyenne
aura une formule spécifique pour les élèves porteurs de cette mention. »
Précisé : « épreuves écrites (DS) et orales (colles) ».

## Ce qui était

Un élève sans aucune note dans une matière de l'en-tête du conseil n'a pas
de moyenne générale : « Pas de moyenne générale : CAT manque. » Ses copies
manquantes retenaient aussi le gel, le rendu des DS et la clôture des
colles.

## Ce qu'on fait

Arbitrage (Sadik, 25 nov.) : **une dispense par élève**, posée une fois sur
son inscription, plutôt qu'une mention devoir par devoir.

- **La donnée** : `dispenses` (année, élève, matière ; migration 0196), sur
  la carte de l'élève, *Dispensé de*, enregistrée avec la carte.
- **La moyenne générale** : Σ coef·moy / Σ coef sur les matières qu'il suit ;
  la matière dispensée n'est ni au numérateur ni au dénominateur, et ce
  n'est pas un manque. Le bulletin la dit « Dispensé ».
- **Les épreuves écrites** : l'élève n'est pas de la liste d'un DS de la
  matière — ni copie à saisir, ni copie attendue au rendu, ni case vide au
  gel, ni dans la moyenne, le rang ou l'échelle de la classe.
- **Les épreuves orales** : il n'est pas d'une colle de la matière, même
  resté dans un groupe — ni fiche attendue à la clôture, ni planche dans
  *Mes tâches* — et le devoir « Colles » ne lui porte pas de moyenne.

## Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — **la dispense** | migration 0196 ; la règle, partout où l'on compte ; *Dispensé de* sur la carte ; « Dispensé » au bulletin |
| 2 — **le montrer** | les grilles des notes et des moyennes disent « Dispensé » au lieu de taire l'élève |
| 3 — **recette** | au téléphone : poser une dispense de CAT, voir le DS, la colle, le conseil et le bulletin |
