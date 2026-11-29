# 0.22.20 — Le biais des colleurs

Sadik, 29 nov. 2026 : « Les colleurs d'une même matière ne suivent pas la
même échelle de notation. La moyenne est au final non équitable car
certains élèves ont passé plus de colles avec les profs "généreux". »

## Ce qui était

La moyenne de colles d'un élève était la moyenne de ses notes sur 20, telles
que chaque colleur les avait données.

## Ce qu'on fait

- **Le biais d'un colleur se mesure sur des élèves communs.** Une note se
  lit comme le niveau de l'élève dans la matière plus le biais du colleur ;
  les deux s'estiment ensemble (moindres carrés), par matière, niveau et
  trimestre. La rotation des groupes fait passer chaque élève chez plusieurs
  colleurs : c'est sur eux que les colleurs se comparent.
- **Les biais sont centrés** : la moyenne de la matière ne bouge pas.
- **Peu de notes, biais réduit** : × n / (n + 10), constante du code.
- **Garde-fou** : un colleur qui ne partage aucun élève avec un collègue
  n'est pas mesurable ; ses notes restent brutes.
- **Les matières gardées brutes** sont une décision du centre :
  *Paramètres › SIS › Barèmes › Ajustement des colles* (à az : chimie,
  anglais, CAT).
- **La colle garde sa note** ; seule la moyenne prend la note ajustée
  (colonne Colle, relevés, fiche, conseil, bulletin).
- **La direction voit les biais** : même section, par trimestre, niveau et
  matière.

## Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — **le biais** | le calcul, appliqué aux moyennes ; le réglage et le tableau des biais |
| 2 — **recette** | au bureau et au téléphone : la section, une moyenne avant/après |
| 3 — **l'encadré** | *Relevés de colles* explique le calcul de la moyenne aux professeurs et à la direction — exception voulue à « l'écran ne commente pas » (Sadik, 29 nov.) ; il nomme les matières gardées brutes |
