# 0.19 — Les planches en HTML

Sadik, 11 oct. 2026 :

> *Mes colles*, qui a précédé l'éditeur Markdown, utilise Typst pour le
> rendu SVG à l'écran, ce qui détonne avec les nouvelles fonctionnalités
> (rendu rigide qui ne s'adapte pas à l'écran). Passer à un rendu HTML dans
> *Planche* et dans *Évaluer*. On garde Typst pour les rapports.

Une refactorisation : rien de neuf pour le colleur, sinon que ce qu'il lit
à l'écran s'adapte à l'écran.

## 1. Aujourd'hui

Deux écrans du colleur montrent une planche **composée par Typst en
image** (SVG d'une page, de largeur fixe) :

| écran | ce qu'il montre | comment |
| --- | --- | --- |
| *Planche* | l'aperçu de la planche d'un élève, à côté de la saisie | le texte part au serveur à chaque pause de frappe, Typst le compose, l'image revient |
| *Évaluer* | l'énoncé de l'élève, pendant qu'on le note | une image de 130 mm de large, qu'un zoom maison agrandit et qu'on fait glisser |

Le texte ne se replie pas à la largeur de l'écran : au téléphone, on lit
une page réduite, ou on la promène au doigt. Et chaque frappe coûte une
composition au serveur.

Depuis, les éditeurs (0.32) rendent le même Markdown **en HTML**, dans le
navigateur : formules, encadrés, images, à la taille de l'écran. C'est ce
rendu que les deux écrans prennent.

## 2. Ce qui change

- **Planche** — l'aperçu se rend dans la page, au fil de la frappe, sans
  aller au serveur : l'en-tête de la planche (matière, colleur, classe,
  créneau, salle, groupe, élève, programme), puis les énoncés. Le texte se
  replie à la largeur de l'aperçu ; au téléphone, à celle de l'écran.
- **Évaluer** — l'énoncé se rend de même, replié à la largeur de la carte.
  **Le zoom disparaît** : le texte se replie, il n'y a plus rien à agrandir
  ni à promener.
- **Les fichiers inclus** (`![[figure.png]]`, `![[sujet.pdf#2]]`), pris au
  dépôt de la séance : une image se montre à sa place ; **une page de PDF
  se dessine dans le navigateur** (pdf.js, déjà employé par *Fichiers*) ;
  un PDF sans numéro de page se montre en entier, page après page.
- **Ce qui reste à Typst** : tout ce qui s'imprime ou s'envoie — le PDF
  d'une planche, les planches du groupe à imprimer, les rapports de colle
  (dont l'énoncé que l'élève reçoit).

L'écran et le papier ne seront plus la même image : l'écran se replie, le
papier se pagine. C'est le but.

## 3. Ce qu'on ne fait pas

- **Pas de changement au texte des planches** : le Markdown enregistré ne
  bouge pas. Relevé du 11 oct. : 96 planches, aucune ne porte de Typst brut
  ni d'inclusion — aucune ne change d'aspect au passage.
- **Pas de changement aux rapports** ni au PDF : Typst, tel quel.
- **Pas de *Présentation* ni de *Plein écran*** dans ces deux écrans : ils
  restent ceux des éditeurs.

## 4. Les lots

| lot | | ce qui se montre |
| --- | --- | --- |
| 1 | la planche en HTML | un composant commun : l'en-tête et les énoncés, rendus comme dans les éditeurs ; les inclusions d'images et de pages de PDF ; épreuves |
| 2 | *Planche* | l'aperçu au fil de la frappe, sans le serveur ; le PDF reste sur demande |
| 3 | *Évaluer* | l'énoncé en HTML ; le zoom retiré |
| 4 | le ménage | les deux compositions SVG retirées du serveur, et ce qui ne servait qu'à elles |
| 5 | recette | une planche avec formules, encadré, image et page de PDF, au poste et au téléphone, avec un bloqueur actif |

Pas de migration : rien ne change en base.

## 5. Tranché (Sadik, 11 oct.)

1. **Plus de zoom dans *Évaluer*** — ni crans ni taille de texte : le
   texte se replie à la largeur de la carte.
2. **L'en-tête à l'écran : l'élève et le programme** ; le PDF garde
   l'en-tête entier.

Rien ne reste à trancher : le plan s'exécute.
