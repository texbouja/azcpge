# 0.02.8 — La barre repliable

Sadik, 6 oct. 2026 : le courrier replie sa barre latérale par un double
chevron, pour n'en garder que les icônes ; la même chose au SIS et au LMS
donnerait l'espace aux écrans de travail (les colles d'abord). Et colorer
leurs icônes comme celles du courrier, pour les repérer barre repliée.

Suite de 0.02.5 (la chrome commune) : la barre du SIS et celle du LMS
reprennent un geste de plus du courrier.

## Ce qui change

- **Le double chevron**, en tête de la barre, à gauche du titre, comme au
  courrier. Repliée, la barre fait 48 px — la largeur du courrier — et ne
  garde que le chevron. Au téléphone, la barre reste le panneau glissant :
  pas de repli.
- **L'état est une commodité de qui regarde** : dans son navigateur, un par
  module (`barre-repliee:sis`, `barre-repliee:lms`).
- **Repliée**, chaque section devient un groupe séparé par un filet ; chaque
  entrée, une icône de 32 px, son nom au survol, l'entrée vue marquée ; un
  repère chiffré devient un point.
- **Les teintes** sont celles des dossiers du courrier, et suivent **son
  réglage** (*icônes colorées*) : un seul interrupteur pour les trois
  modules.
  - SIS : une teinte par section — Inscriptions bleu, Le temps violet,
    Scolarité vert, Moi ambre.
  - LMS : **le cours porte un monogramme dans la teinte de sa matière**
    (*Ma* bleu, *Ph* violet, *Ch* vert, *Fr* rose, *An* ambre, *CA* orange,
    *In*/*SI* cyan) ; repliée, quand toute une section est d'une seule
    matière (un professeur dans plusieurs classes), la tuile montre la
    **classe**, qui seule distingue. Les autres entrées ont une icône
    (colles, programme, publications, cahiers, espaces, activités, archives,
    partages, administration).
