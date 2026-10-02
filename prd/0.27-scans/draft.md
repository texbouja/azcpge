# Scanner des documents 
Une fonction centralisée de scan serait utiles à bien des égards dans la plateforme. Plusieurs composant en ont déjà besoin et doivent se contenter des fonctions brutes des caméras embarquées sur les mobiles. 

Des bibliothèques open-sources sans paywall existent. Elle permettront d'améliorer l'expérience utilisateur en ajoutant la détection de bords ou le redressement de perspective ainsi que des filtres photos adaptés au scan de texte et une compression maximale. Je cite sans fournir une liste exhaustive :
- L'API HTML5 standard pour la capture d'image 
- WeScan.js 
- DocScanner.js / ImgTouchCanvas
- React-Perspective-Cropper (ou Perspective-Cropper) 

Se renseigner et faire un choix sur les composantes à intégrer avec la condition de ne pas pénaliser les performances de la plateforme. 

La capture et le traitement se font sur le client, l'assemblage du PDF sera délégué au serveur, un backend typst (s'il convient). 

Le composant remplacera toutes les implémentations déjà en place et son bouton d'action devra être distinct du bouton 'joindre' un fichier. Le bouton ne devra être visible que sur les appareils mobiles (smartphone et tablette numerique)