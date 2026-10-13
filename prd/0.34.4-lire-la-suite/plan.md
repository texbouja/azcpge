# 0.34.4 — Lire la suite

Sadik, 13 oct. 2026 : tronquer les annonces trop longues, et ajouter un lien
*Lire la suite* qui ouvre l'annonce comme on ouvre un article du blog.

## Ce qui change

- **Sur le mur**, le corps d'une carte s'arrête à une hauteur (20 rem, une
  vingtaine de lignes) ; s'il la dépasse, il s'estompe et **Lire la suite**
  paraît sous lui, à côté du lien *Ouvrir* de ce qu'elle annonce.
- **L'annonce ouverte** prend la page, à son adresse
  (`/lms/annonces/<id>`) : le retour, le menu ☰, puis — dans la mesure et le
  défilement de la visionneuse (0.32.6), sa table des matières comprise —
  le titre, l'auteur, l'heure, le texte, le lien, le fil. Revenir rend le mur
  où on l'avait laissé, recherche et filtre compris.
- **Le courrier d'une annonce** mène à cette adresse, et non plus au mur.

Une route lit une annonce pour qui la lit (`GET /api/lms/mur/:id/lire`) :
404 à qui ne la lit pas.

## Les lots

| lot | | ce qui se montre |
| --- | --- | --- |
| 1 | la carte tronquée, l'annonce ouverte | poste et téléphone |
