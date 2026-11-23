# 0.13.5 — La grille des notes

Sadik, 23 nov. 2026 : « L'interface de saisie des notes dans l'écran SIS
idoine n'est pas du tout pratique. L'écran est encombré d'informations
inutiles (les libellés) et manque de possibilités de filtrage. Une grille
simple comme dans un tableur serait plus adéquate. »

## Ce qui était

La saisie de 0.13.1 posait une **carte par élève** (`CarteImport`, celle de
l'import) : chaque carte répétait ses libellés — ID, NOM, PRÉNOM, NOTE,
CORRECTEUR —, cinq champs pour une note. Il fallait *Saisir* pour la
déployer ; le seul filtre était *À corriger*.

## Ce qu'on fait

- **Une grille** : un en-tête pour toutes les lignes ; une ligne par
  élève — l'état, l'élève, la note, le correcteur. L'ID n'est plus montré.
  Une épreuve de plusieurs classes les sépare d'une ligne de tête chacune.
- **Le tri** (Sadik, 23 nov.) : par nom ou par rang — la note, de la plus
  haute ; absent et sans note en bas —, toujours classe par classe, d'un
  clic sur l'en-tête, dans l'adresse. L'ordre se fige au tri et à chaque
  relecture, pour qu'une ligne ne fuie pas sous le curseur ; un second clic
  le recalcule.
- **Ouverte avec l'épreuve** : plus de bouton *Saisir*.
- **Le clavier d'un tableur** : Entrée et ↓ descendent la colonne, Maj+Entrée
  et ↑ la remontent. **Coller une colonne** d'un tableur dans une cellule la
  répand vers le bas, sur les lignes montrées.
- **Les filtres**, dans l'adresse (0.11.1) : l'élève (sans accents), la
  classe, les copies (sans note, à corriger), le correcteur. Le compte des
  lignes montrées, en donnée.
- Une erreur se lit sur sa cellule (bordure, `title`) ; la ligne se teinte.
- Vérification au départ d'une cellule, comme avant ; la réponse ne porte
  plus que les verdicts, ce qu'on a tapé pendant l'aller-retour demeure.
- L'import, *Enregistrer*, *Rendre*, le motif : inchangés.

## Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — **la grille** | `GrilleDesNotes` ; la saisie l'ouvre ; ses tests |
| 2 — **recette** | au téléphone et au bureau : une épreuve de deux classes, filtres, collage |
