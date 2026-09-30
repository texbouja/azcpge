# Refactorisation des classes 
Les classes dans SIS ne sont qu'une vue regroupée des inscriptions élèves. Cette presentation avait un sens au début à cause de l'absence d'autre fonctions dans SIS. Ce n'est plus le cas maintenant. Classes peut devenir la d'accès à toutes les informations disponibles dans la base, élève par élève. Toutes ses métadonnées fixes, ses moyennes, ses absences, est ses fiches de colles (plus tard). 

## Une nouvelle clause 
J'aimerai que tu ajoute dans l'introduction du plan une clause à laquelle tu accordes peu d'intérêt d'habitude tant tu te focalise sur les ponctions plus que leurs présentations. J'aimerai avoir un design moins plat pour la présentation, quelque chose qui mette en valeurs les informations les plus utilies.

## Présentation 
On conserve les écrans des classes mais un écran n'est plus une copie des Inscriptions de la classe. Une nouvelle présentation doit être mise en place. L'écran doit être filtrable par nom. Chaque élève dispose d'une carte pliable qui est monté différemnt selon le rôle 
### Pour staff et superstaff
- les informations personnelles : identité, adresses emails, numéro de téléphone, infos parent
- une grille avec l'historique de ces notes de ds, une matière par ligne (qui rappelle celle du bulletin)
- ses absences 
- la carte est susceptible de montrer d'autres informations lorsu'elle seront mise en place (historique des colles, sujet de TIPE...)
### Pour les enseignants
les prof ne voient que le nom, l'adresse email comme lien actif qui ouvre Mail pour la rédaction d'un email. Pas de numéro de teléphone et pas d'infos parent. Bien sûr ils voient les grilles de suivi des élèves. 
### Pour les élèves
Les cartes crées dans Classes seront plus tard montées en tant que "Ma Fiche" pour les élèves et on a intérêt tous les deux à ne pas décevoir les jeunes :)
