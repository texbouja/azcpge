# 0.37 — La liseuse PDF

Sadik, 13 oct. 2026 :

> Je n'apprécie guère l'afficheur PDF de Bulwark. Il est fait pour jeter un
> coup d'œil sur un fichier dans Files, et non comme un support de lecture.
> On le conserve tel quel dans Bulwark (Files et Mail), mais on conçoit
> notre propre composant pour le LMS. Le nouveau composant adopte les
> conventions de l'afficheur de rendu Markdown, avec ses boutons Plein écran
> et TOC (la TOC du PDF) ; on ajoute les marque-pages.

Tranché (Sadik, 13 oct.) : la **table** est le sommaire que le PDF porte en
lui (ses signets — les `\section` d'un PDF LaTeX, les titres d'un Word) ;
les **marque-pages** sont ceux du lecteur, posés sur une page et gardés pour
lui, sur ce document.

## 1. Où

Les **PDF du LMS** : les pièces d'une publication, celles du cahier de
textes. *Fichiers* et le courrier gardent l'aperçu de Bulwark.

- Dans une publication, la liseuse **prend la page**, comme un document des
  éditeurs (0.32.6) : le retour, le titre, *Télécharger*.
- Dans le cahier de textes, elle s'ouvre **par-dessus**, en plein écran de
  la fenêtre, avec sa croix.

## 2. La liseuse

Le cadre de la visionneuse (0.32.6) :

- **les pages** l'une sous l'autre, à la largeur du cadre jusqu'à une page
  lisible (900 px), sur fond gris ; une page ne se dessine qu'à l'approche
  de la vue — un polycopié de deux cents pages ne pèse que ce qu'on lit ;
- **la barre** : la page où l'on est (`12 / 48`) ; *Marque-page* sur cette
  page ; *Plein écran* ; le bouton du panneau sur petit écran ;
- **le panneau** : à droite sur grand écran (≥ 1280 px), derrière son bouton
  sinon, refermé d'un toucher au dehors (0.36) — le **sommaire** du PDF,
  la section où l'on lit marquée ; puis les **marque-pages**, chacun avec sa
  page et la section qui la contient. Un PDF sans sommaire ni marque-page
  n'a pas de panneau.

**Le zoom** : 100 % est la page à la largeur du cadre ; *−* et *+* (125,
150, 200, 300 %), le pourcentage pour revenir à la largeur. Au téléphone,
où une page à la largeur de l'écran ne se lit pas, un double toucher passe
à 200 % et revient, deux doigts zooment librement jusqu'à 400 % ; la page se
redessine nette à chaque zoom fixé.

Le texte du PDF ne se sélectionne pas (les pages sont dessinées) ; les liens
internes d'un PDF ne s'y suivent pas : *Télécharger* ouvre le document dans
le lecteur de l'appareil, qui les sait.

## 3. Les marque-pages

Gardés **en base**, pour suivre le lecteur d'un appareil à l'autre : une
adresse, une clé du document (`piece:<id>` — la pièce d'une publication ou
d'une entrée du cahier), une page. Rien d'autre : la section se lit dans le
sommaire à l'affichage. Chacun ne lit et n'écrit que les siens.

## 4. Les lots

| lot | | ce qui se montre |
| --- | --- | --- |
| 1 | les marque-pages en base | migration 0132, la route ; épreuves |
| 2 | la liseuse | les pages, la barre, le panneau ; dans les publications et le cahier |
| 3 | recette | un PDF à sommaire ; poste et téléphone |
| 4 | ajustements | Sadik, 13 oct. : *Télécharger* plutôt que « PDF » ; le numéro de page mène à une page tapée ; en plein écran, les pages à toute la largeur, un filet entre elles |

## 5. Recette (13 oct.)

Sur un banc local (le code du dépôt, `next dev`), un PDF de huit pages à
sommaire de trois niveaux composé par Typst, les marque-pages simulés :

- **1440 px** : la page à 900 px, le sommaire en colonne avec ses pages
  (`1.2 Convergence 3`), la section où l'on lit marquée dans le panneau et
  dans la barre ; un titre choisi mène à sa page (`7 / 8`) ; *Marque-page*
  pose la page 7, le panneau la montre avec sa section ;
- **390 px** : le panneau derrière son bouton, refermé par le choix d'un
  titre ; double toucher 100 → 200 → 100 %, *+*, l'ajustement à la largeur,
  le pincement jusqu'à 400 % — la page redessinée à chaque zoom fixé ;
  aucun débordement ;
- seules les pages proches de la vue sont dessinées (deux à quatre
  canevas sur huit).

En ligne : la liseuse est posée sur les pièces PDF des publications et du
cahier de textes ; aucune publication du centre n'en porte encore.

Recette du lot 4 (13 oct., banc local) : *Télécharger* à la place de « PDF » ;
le compteur se touche, `6` puis Entrée mène à `6 / 8`, Échap rend le
compteur sans bouger ; en plein écran, la page prend toute la zone de
lecture (au bord), 4 px entre deux pages, le sommaire décalé sous les
boutons flottants. Poste et téléphone.
