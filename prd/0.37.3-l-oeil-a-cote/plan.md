# 0.37.3 — L'œil à côté du téléchargement

Sadik, 29 oct. 2026 : « Partout où il y a un PDF attaché avec une icône
de téléchargement, il doit y avoir une icône œil pour le voir dans la
plateforme. »

La liseuse existe (0.37) et s'ouvre par-dessus un écran (`LecturePdf`,
`parDessus`) ; les pièces du Mur et des publications ont déjà leur œil.
Un composant le pose partout ailleurs : **`OeilPdf`** — l'œil, et la
liseuse par-dessus, avec le même PDF que le téléchargement.

## Où il manque

| écran | le PDF | aujourd'hui |
| --- | --- | --- |
| TIPE, pièces de la carte | joint | télécharger seul |
| rapport de colle, fichiers inclus | joint (s'il est en PDF) | télécharger seul |
| sujets de concours | joint | le nom ouvre la liseuse, sans œil |
| publication : document lié, `.md` joint | composé | télécharger le PDF |
| lecture d'un document | composé | télécharger le PDF |
| article du blog | composé | télécharger le PDF |
| éditeur Markdown | composé | télécharger (`FileDown`) |
| évaluation d'une colle, le rapport | composé | télécharger |
| planches, le PDF du groupe | composé | télécharger, après le choix du format |
| conseils, bulletins (lot, élève) | composé | un nouvel onglet, la visionneuse du navigateur |

Un PDF composé se compose une fois par geste : l'œil le compose, comme
le téléchargement ; la liseuse propose ensuite de le télécharger, sans le
recomposer.

## Lot

Un lot : `OeilPdf`, les dix écrans, la vérification au téléphone et au
bureau.

## Clôture

**Clos le 7 nov. 2026, sans recette.** Ce qui restait (« la bascule, la vérification au téléphone ») était une recette ; Sadik la lève : le code est en ligne depuis, et l'usage en tient lieu.
