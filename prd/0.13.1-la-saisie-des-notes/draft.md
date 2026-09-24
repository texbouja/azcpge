# La saisie des notes

*Transmis par Sadik le 24 sept. 2026, en séance, et recopié tel quel.*

0.13.1 : réecrir 'Saisie des notes' pour qu'elle profite du nouveau système d'import. Au moment ou le devoir est crée (depuis Agenda), il n'est pas une carte mais un titre déroulable de section avec trois champs pour la note globale, la note minimale et la note maximale suivi de trois boutons :
- saisir : qui insère une liste de cartes individuelles des élèves pour la saisie manuelle 
- importer : qui importe depuis un fichier préparé extra-plateforme  
- enregistrer pour enregistrer les données dans la base. 
Les champs sont : ID, NOM, NOTE, CORRECTEUR.  L'écran contient au final les mêmes données que ce soit par saisie ou par import. 
Les trois notes figurant avec le titre sont renseignées au moment de la saisie/import des notes, elles ne viennent pas depuis Agenda. 

Je me pose aussi la question : a-t-on fait le bon choix avec le bouton d'édition et la modale ? Ce ne sera pas bien pratique pour la saisie. Puisque les imports se font systématiquement dans des cartes individuelles pourquoi ne pas ajouter les champs éditables directement dans la carte. Si c'est accépté se sera un amendement de 0.13 et non faisant partie de 0,13.1
