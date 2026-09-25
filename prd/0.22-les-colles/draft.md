# Le gestions des colles 

## Présentation 
Les colles sont des intérogations orales hebdomadaires.
Dans une classe les élèves sont subdivisés en groupes de colles. Chaque groupe passe ses colles selon un calendrier rotatif (colloscope). Les colleurs sont les profs de la classe pour une grande partie mais aussi ceux de la même matière des autres classes, parfois des prestataires externe à l'établissement. 
Un élève passe deux colles chaque semaine. Une de math ou de physique en alternance hebdomadaire et une de français ou d'anglais selon le même principe. 

## Application de référence 
Mon application desktop https://github.com/texbouja/azprose implémente (à sa façon) toute la logique métier des colles, depuis la conception des planches de colles, le déroulement des scéance et l'envoi des comptes rendus aux élèves. 
Elle est en Tauri/Svelte et utilise sqlite pour l'organisation des données internes. Celle des colloscopes mais pas encore le stockage des évaluations des élèves. 

## Objectif :
Reprendre le workflow en entier :
- les colloscope et leurs métadonnées résident dans la base (un calendrier d'un type spécial) 
- le prof forme les planches de colles dans l'application, aidé en cela par les données des colloscope (qui a colle cette semaine, quel créneau, dans quelles salle), les planches sont ajoutées manuellement aux fiches. Files de Bulwark pourrait être mis à profis pour cette opération. Pour faires simple les planches sont stockées sous format image. Plus tard sous format PDF ou même sous format Markdown éditable ;  - le prof peut  générér des handouts par logique backend et les fournir  aux élèves le jour de la colle ;
- le prof effectue l'évaluation sur son appareil, ordinateur ou smartphone, un carrousel fiche par fiche. 
- les données de l'évaluations sont persistées dans la base ;
- le prof envoit les comptes rendus aux élèves sur leurs adresses emails internes. Le comporte rendu comporte la planche et l'évaluation, notes et appréciation.

## Le rôle de Typst 
Typst peut être mis à contribution en au moins deux étapes : 
- la génération des handouts; 
- celle des comptes rendu. 
Y recourrir permet d'emblée de supporter le PDF et peut être même le markdown (à travers des paquets typst d'interprétation markdown). Malheureusement tout le monde ne connait pas Typst, ce qui aurait simpifié le process. 

Deux mentions de Typst résident maintenant dans deux chantiers : 0.04 et 0.06. Le premier ayant la précédence c'est lui qui s'occupera de la mise en place de la chaine de travail Typst, chaine qui sera reprise par 0.06. 
À signaler : le binaire Typst est dejà présent dans le sytème, mais hors docker. C'est un binaire autonôme, donc une simple copie peut le rendre disponible dans l'image docker, le bind mount restant aussi une option.   

## Le colloscope 
Un tableau qui doit être standarisé pour rendre possible l'import. Un échantillon de colloscope sera fourni lors de la submission du draft. La discussion du plan permettre de décider des implémentations nécessaire. 