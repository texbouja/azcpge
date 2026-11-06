# 0.32.20 — L'arabe dans les PDF

Sadik, 6 nov. 2026 : « Typst ne gère pas encore le texte RL. Vérifie s'il y
a une solution sachant qu'on passe par cmarker. »

L'écran sait écrire l'arabe de droite à gauche depuis 0.32.16 ; les PDF
non. Dans un rapport de colle de culture arabe, l'énoncé sortait aligné à
gauche, sa ponctuation au mauvais bout, ses puces à gauche — et dans une
police à chasse fixe, faute de mieux : la police du centre, Fira Sans, n'a
aucune lettre arabe.

## Ce qui change

- **L'arabe a sa police** : FiraGO, la famille Fira étendue à l'arabe —
  le texte des PDF passe tout entier de Fira Sans à FiraGO (lot 2), les
  formules restent en Fira Math.
- **Chaque bloc prend son sens**, comme à l'écran : un paragraphe, un
  titre, une liste, une citation en arabe se compose de droite à gauche ;
  une formule en tête ne décide pas ; une formule seule suit le bloc qui la
  précède.
- **Partout où un PDF se compose** : rapports et planches de colle
  (énoncé et observations), documents, articles, bulletins (appréciations).

## Ce que Typst fait, ce que nous faisons

Typst compose de droite à gauche un paragraphe dont le texte est déclaré
`rtl`, et place juste un mot français ou une formule au milieu d'une phrase
arabe. Ce qu'il ne sait pas, c'est décider seul du sens de chaque
paragraphe ; et cmarker, qui traduit le Markdown, reçoit l'énoncé d'un seul
tenant. Le socle coupe donc le texte, avant cmarker, là où le sens change,
et déclare le sens de chaque morceau.

## État — livré le 6 nov. 2026

Livré tel que prévu. Éprouvé sur un rapport de culture arabe (titre,
paragraphe avec formule, liste, citation, paragraphe français, observations
en arabe) et sur une appréciation de bulletin.

## Lot 2 — FiraGO (6 nov.)

Sadik : « On switche vers FiraGO, qui inclut les caractères arabes, pour
rester sur Fira. » Le texte des PDF passe de Fira Sans (relayée par Noto
Sans Arabic) à FiraGO, une seule famille pour le latin et l'arabe. FiraGO
n'ayant pas de version condensée, les petits intitulés en capitales gardent
Fira Sans Condensed. Noto Sans Arabic et les fichiers Fira Sans devenus
inutiles sont retirés.
