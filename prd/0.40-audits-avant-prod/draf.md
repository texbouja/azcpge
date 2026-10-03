# Audit avec l'entrée en production

Il est temps d'entrer en production. Pour éviter les surprises un audit global doit être effectué. Tu déecidera des aspects à contrôler. Je mentionne ci-dessus quelques points mais la liste est limitée par mon ignorance. 

## Objectif
Le but du chantier n'est pas de corriger les problèmes repérés mais d'en dresser la liste. Chacun pouvant être traité par la suite dans d'autres chantiers à venir.   

Une partie que ne devrait pas couvrir l'audit et pour laquelle on dédiera un chantier est la séparation entre développement et production. Le chantier 0.10.2 à commencé par poser les questions et il s'est dégagé une piste qui sera probablemet suivie : une machine dev et machine pour la prod. Il est fort probable que ce VPS servira au maintient et au déeveloppement du projet tandis qu'un machine plus capable hébergera la production. Cela implique que la version de production sera hébergée sous un autre nom de domaines.  

## Exemples de points à auditer 
- la séparation stricte entre code métier et données de la plateforme. Les variables d'environnement et les configurations de mise en route doivent être traitées avec rigueur. Aucune donnée du site, noms de domaine compris, ne doit vivre dans la base de code de la plateforme.
- la sécurité bien sûr, celles de Stalwart et de Better Auth en priorité. La sécurité aussi inclut le contrôle des dépassements de droits des utilisateur. Chacun doit être limité aux droits que lui procure son rôle et ne doit voir que ses propres données. Prévoir aussi les mauvaises manipulations de la part des staff et des profs qui risquent de rompre les frontière et rendre publiques les données privées.    
- les performances et les garde-fous du stockage. Repérer les fonctions consomatrices et les mesurer. Tous point d'entrée de données externe doit être limitée par un quota de stockage. Vu les capacités de la machine actuelle disons 250Mb pour les élèves et 1Gb pour les profs. Ces limites doivent être paramétrables à chaud dans les images docker mais pas forcéement depuis l'UX app.    