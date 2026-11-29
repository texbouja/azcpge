# 0.13.8 — Les notes décidées

Sadik, 29 nov. 2026 : « Pour les élèves "Dispensés" et ceux sans aucune
note, le champ de la moyenne devient éditable par la direction. Cela
évitera le blocage du calcul de la moyenne générale dans d'autres écrans
et laissera à la direction la liberté de décider. » Puis : « C'est aussi
valable pour les DS. […] TRAORE recevra ses notes d'anglais en CAT. Les
absents, eux, auront une note décidée par la direction ou le conseil. Ce
sera aux membres de la direction de le faire manuellement. » Et : « Il
faut combler tous les cas qui excluent un élève du calcul de rang. »

## Ce qui était

Trois cas écartaient un élève d'un rang :

- **un absent à un DS** : ni note sur 20, ni rang d'épreuve (règle 5) ;
- **un dispensé de la matière** (0.04.12) : hors de ses épreuves, de sa
  colonne « Colle », de sa moyenne de matière ;
- **un élève sans colle notée** sur le trimestre : pas de moyenne de
  colles. La direction pouvait lui en poser une (30 sept.), mais l'écran
  qui le permettait est parti de *Saisie des notes* (0.04.14, lot 2).

Une moyenne de matière manquante écarte l'élève du rang de la matière, et
bloque le conseil.

## Ce qu'on fait

- **La moyenne de colles posée** : sur *Relevés de colles*, un trimestre
  choisi, la case « Moyenne » d'un élève sans moyenne — aucune colle notée,
  ou dispensé — se saisit par la direction (`superStaff`, `admin`). Elle
  s'écrit sur la colonne « Colle » du trimestre, comme le faisait l'ancien
  écran, et porte une épingle. Pour un dispensé, elle compte : la dispense
  ne couvre plus que ce qui n'a pas de note.
- **La note décidée d'un DS** : dans *Saisie des notes*, la direction
  fixe la note sur 20 (0.13.7) d'un absent ou d'un dispensé. La copie
  garde ce qu'elle était — absente, ou sans copie — et la note sur 20
  décidée vaut, hors de l'échelle des autres, rang compris.
- **La dispense** ne vaut, au conseil, que pour une matière où l'élève n'a
  aucune note : une note décidée ou posée l'y fait compter.
- **La grille** : un dispensé n'y entre que par une note décidée ; ses
  autres cases disent « disp. », ni note ni trou.
- *Relevés de colles* explique ce calcul dans son encadré (0.22.20, lot 3).

## Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — **la moyenne de colles posée** | *Relevés de colles* : la case éditable, l'épingle ; le dispensé dans la grille et au conseil |
| 2 — **la note décidée d'un DS** | *Saisie des notes* : la case /20 d'un absent et d'un dispensé, à la direction ; le rang |
| 3 — **migration** | la contrainte `notes_absent_ou_notee` admet une copie sans note brute ni absence quand sa note sur 20 est décidée |
| 4 — **recette** | au bureau et au téléphone : TRAORE en CAT, un absent, un élève sans colle |
