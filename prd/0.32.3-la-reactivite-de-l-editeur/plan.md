# 0.32.3 — La réactivité de l'éditeur

Sadik, 10 oct. 2026 : visuellement réussi, mais pas viable faute de
réactivité ; peut-être un autre choix de synchronisation React.

## Mesuré (10 oct.)

Un document de 156 lignes, 96 formules, 24 encadrés : **60 caractères en
7,4 s** — 120 ms par touche, 56 tâches longues (jusqu'à 159 ms). Et un
encadré déplié se repliait à la touche suivante.

La cause : chaque touche recomposait **tout** le rendu, sur-le-champ —
markdown-it, chaque formule par KaTeX, DOMPurify, le pliage — et React
remplaçait le HTML entier.

## Ce qui change

- **KaTeX en cache** : une formule inchangée ne se recompose pas ; seule
  celle qu'on écrit.
- **Le rendu suit le texte après une pause de frappe** (200 ms), non à
  chaque touche : la frappe n'attend plus jamais le rendu.
- **L'éditeur et la visionneuse sont mémoïsés** : une touche ne refait
  plus que ce qui dépend du texte.
- **Un encadré déplié le reste** d'un rendu à l'autre (par type et par
  rang dans le texte).

## Lot 2 — la frappe libérée de React

Sadik, 10 oct. : « pas encore suffisant, l'expérience de rédaction doit
rester vraiment fluide, sans saccade » ; prêt à renoncer au rendu en temps
réel (rendu par intention), voire aux encadrés s'ils en sont la cause.

Mesuré : ~88 ms par touche (processeur ralenti ×4), **avec ou sans
encadrés, avec ou sans formules** — ni les uns ni les autres n'en sont la
cause. Le JavaScript compte peu ; le reste est le travail du navigateur
(style, mise en page, peinture) que déclenche chaque touche : l'écran
entier refait par React (`setTexte`), la visionneuse comprise, et le
statut d'enregistrement qui tournait tant qu'on tapait.

- **Le texte vit hors de l'état React** (`lib/lms/source-de-texte.ts`) :
  l'éditeur l'écrit, l'enregistrement et le PDF le lisent, la visionneuse
  s'y abonne. Une touche ne refait plus aucun rendu React.
- **La visionneuse rend après la pause (400 ms), quand le navigateur a le
  temps**, et **ne remplace que les blocs changés** : les formules des
  autres ne se remettent pas en page.
- **Le texte riche ne se sérialise plus à chaque touche** : à la lecture.
- **Le statut ne tourne que pendant l'envoi** ; « à enregistrer » est un
  point fixe.

## Lot 3 — le rendu bloc à bloc

Après le lot 2 : 72 ms par touche (×4), 24 ms sans ralentissement, et des
tâches longues de 250 à 350 ms (×4) à chaque pause — le rendu entier,
nettoyé et relu d'un tenant. Et la visionneuse coûte encore 24 ms par
touche (×4) par sa seule présence : son contenu se refait à chaque image,
proportionnellement à sa taille.

- **Le rendu bloc à bloc** (`rendreParBlocs`) : un bloc par élément de
  tête, gardé en cache par sa source ; après une frappe, seul le bloc
  touché se recompose, se nettoie et se pose.
- **Un bloc hors de la vue ne coûte rien** : `content-visibility: auto`
  par bloc ; la boîte du bloc porte les marges de son contenu.
- **Les encadrés se numérotent au rendu**, non par compteur CSS, qu'un
  bloc isolé ne transmet pas.

## Lots

| lot | |
| --- | --- |
| 1 | la frappe libérée du rendu |
| 2 | la frappe libérée de React |
| 3 | le rendu bloc à bloc |
