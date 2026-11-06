# 0.50.2 — La conversion en PDF

Sadik, 6 nov. 2026 : des professeurs publient des .docx et des .pptx. Après
l'évaluation de trois pistes — lecture en direct dans OnlyOffice (0.50.1,
résiliée), conversion par pandoc, conversion par OnlyOffice : « mettre en
place un worker de conversion à travers OnlyOffice ».

## Ce qui change

- **Un document bureautique publié reçoit son PDF.** Word, PowerPoint,
  Excel, OpenDocument : la plateforme le fait convertir par OnlyOffice — le
  moteur de l'éditeur, donc un rendu fidèle à l'original — et dépose le PDF
  à côté de lui, dans le dossier de la publication, **au nom de l'auteur**.
- **L'œil l'ouvre dans la liseuse**, pour tout lecteur de la publication :
  sans limite de connexions, sur tout navigateur, avec marque-pages,
  impression et téléchargement. L'original reste téléchargeable.
- **En tâche de fond** : le PDF paraît quelques minutes après la
  publication ; jusque-là, l'original seul.
- **Un document modifié par son auteur** se reconvertit, le PDF prenant sa
  place ; **les publications déjà en ligne** se rattrapent d'elles-mêmes.
- **Un échec** (document corrompu, protégé) se retente trois fois, puis le
  document reste sans PDF, téléchargeable comme avant.

## Ce qu'on ne fait pas

- Pas de pandoc : il ne lit ni PowerPoint ni Excel, et remet en forme plutôt
  qu'il ne reproduit.
- Pas de conversion hors des publications (Files, Mur) dans ce chantier.
- Une pièce programmée attend d'être révélée pour se convertir.

## Ce qu'il faut à la machine

Le service de conversion d'OnlyOffice est fermé par la clé de son API
(`JWT_SECRET`). Le socle la lit dans le même fichier du coffre
qu'OnlyOffice (`onlyoffice.env`, ajouté à son environnement) : une seule
version de la clé, aucune copie. OnlyOffice télécharge l'original par une
adresse du socle signée, valable dix minutes.

## Lots

1. **Résilier 0.50.1** — fait.
2. **Le worker** : la table des conversions, l'adresse signée de
   l'original, l'appel à OnlyOffice, le PDF déposé et rattaché ; l'œil de
   la publication l'ouvre ; la clé dans l'environnement du socle.
