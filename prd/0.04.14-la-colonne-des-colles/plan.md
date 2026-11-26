# 0.04.14 — La colonne des colles

Sadik, 26 nov. 2026 : « Une colonne unique recevra les moyennes de colle et
doit porter le titre Colle (sans date). » Puis, sur le chemin d'aujourd'hui :
« Saisie des notes permet d'affecter un DS à la moyenne des colles […]. C'est
vrai que c'est un mécanisme non intuitif. Je ne suis pas contre un mécanisme
à part. »

## Ce qui était

La moyenne de colles n'entrait dans la moyenne d'une matière que par un
détour : cocher, dans *Saisie*, qu'un DS sans note « prend la moyenne des
colles ». Personne ne l'a fait : aucune moyenne de colles ne compte à ce
jour, ni au relevé, ni au conseil, ni au bulletin.

## Ce qu'on fait

Arbitrages de Sadik, 26 nov. :

- **Une colonne « Colle » par trimestre**, dans chaque matière qui a des
  colles au colloscope du niveau. Elle porte, pour chaque élève, sa moyenne
  de colles du trimestre.
- **Elle compte** dans la moyenne de la matière comme un DS, **coefficient 1**
  par défaut, réglable dans l'en-tête de la colonne comme celui d'un DS.
- **Elle apparaît d'elle-même** au début du trimestre : personne n'a rien à
  créer. Le détour par *Saisie* disparaît.
- Elle va partout où vont les DS : *Relevés de l'écrit*, la fiche de l'élève,
  le conseil, le bulletin, le gel à la clôture.
- Un élève sans aucune colle notée dans le trimestre n'a pas de note dans la
  colonne ; la direction peut lui en poser une depuis *Devoirs*, comme
  aujourd'hui pour un devoir de colles.
- Un élève dispensé de la matière n'y figure pas (0.04.12).

Sous le capot : la plateforme pose, pour chaque niveau, matière et
trimestre, un devoir « Colle » sur un événement qui n'entre ni dans l'Agenda
ni dans les emplois du temps.

## Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — **la colonne** | la colonne « Colle » de chaque matière, chaque trimestre commencé ; elle compte |
| 2 — **le détour retiré** | *Saisie* ne propose plus d'affecter un DS aux colles |
| 3 — **recette** | au bureau et au téléphone : relevé par matière, fiche, conseil |
