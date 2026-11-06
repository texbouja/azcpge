# 0.50.1 — La lecture pour tous

Sadik, 6 nov. 2026 : « Certains profs publient des fichiers .docx ou .pptx.
Est-il possible de permettre à tous ceux qui ont accès à la publication de
les ouvrir dans OnlyOffice (en lecture seule) ? En attendant de bien faire
comprendre aux enseignants que le PDF est plus pratique. »

Jusqu'ici, un élève devant un .docx publié ne pouvait que le télécharger, et
l'ouvrir — s'il le pouvait — dans une application de son téléphone.

## Ce qui change

- **Dans une publication, l'œil ouvre un document bureautique** (Word,
  PowerPoint, Excel, OpenDocument) dans OnlyOffice, **en lecture seule**,
  pour quiconque lit la publication — élèves compris.
- **Personne n'y écrit** : même l'auteur, d'ici, ne fait que lire ; il
  modifie son document depuis *Files*, comme avant.
- **Files ne change pas** pour les élèves : ils n'y voient ni *Ouvrir* ni
  *Nouveau document* (décision du 11 oct., inchangée : l'édition et la
  création pèsent sur le stockage ; la lecture, non).

Stalwart dit toujours ce que chacun lit : un document qu'on ne pourrait pas
télécharger ne s'ouvre pas davantage.

## Une limite à surveiller

L'édition communautaire d'OnlyOffice compte **20 connexions simultanées**.
D'après son code (`DocsCoServer.js`), un lecteur ordinaire n'est pas compté ;
un lecteur « en direct » (*live viewer*, qui suit les modifications d'un
autre en temps réel) l'est, dans une limite à part, de 20 aussi. Une classe
entière qui ouvre le même document en même temps est le cas à observer.
Si la limite gêne, la voie sûre est celle que Sadik vise : le PDF.

## État — livré le 6 nov. 2026

Livré. Non éprouvé sur un compte élève (aucun compte de recette élève n'est
inscrit) : à vérifier à la première publication en .docx.

## État — résilié le 6 nov. 2026

Sadik, le même jour, après l'évaluation des deux pistes de conversion :
« Je suggère de résilier la solution précédente […] et de mettre en place
un worker de conversion à travers OnlyOffice. » Le code est revenu à son
état d'avant ; la suite est [0.50.2](../0.50.2-la-conversion-en-pdf/plan.md) :
le document bureautique publié se convertit en PDF, que la liseuse ouvre —
sans limite de connexions, sur tout navigateur, fidèle à l'original.
