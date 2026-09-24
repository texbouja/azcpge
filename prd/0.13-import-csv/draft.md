# Import de donnée 
## Description
Le SIS a besoin d'une fonction d'import centralisée qui sache s'adapter aux actions d'import dans les différents écrans. L'import CSV n'a besoin d'aucune dépendance, mais la fonction doit assurer aussi celui des fichier xlsx. Il faudra donc ajouter peut être une dépendance. Elle doit être éprouvée, legère et rapide car les fonctionnalités demandées restent élémentaires. 

## Une fonction pour tous les imports 
C'est donc une fonction API qui sera appelée partout où on a besoin d'importer des donnée sous forme de tabaleaux. Les imports se font vers la base SIS/LMS, mais tout écran avec une action d'import doit offrir la possibilité d'heberger une grille éditable des données importées. L'enregistrement final dans la base se fait par intention avec un bouton spécial, une fois la grille validée. 


## Schema d'import 
- Les champs sont identifiés par les noms figurant dans les entêtes de colonnes. Peut importe leurs ordre et peut importe s'il y a plus de colonnes que l'action d'import n'en demande. 
- Chaque écran proposant une action d'import doit ouvrir les données importées dans une grille dont les champs sont éditables. C'est l'action d'import qui nomme les champs dont elle a besoin et le fichier à importer doit se conformer à ces conditions. 
- Les champs se divisent en deux types : 
    1. des valeurs de la base et qui permettent d'dentifier la ligne de la base à renseigner, 
    2. les nouvelles données à importer dans la base dans la ligne décidé par le type 1.  
certaines action d'import peuvent n'avoiraucun champs de type 1 (Ecran Candidats des Inscriptions par exemple).
- La non conformité des entêtes s'arrête avec bruit, la non conformité du contenu d'une cellule de type 1 avec les données de la base n'arrête pas l'import mais s'inscrit avec un message d'erreur. L'utilisateur se rattrape par une édition directe sur la grille importée.

## Migration 
Toues les actions d'import dans SIS doivent être migrées vers la nouvelle fonction. Les actions à venir l'utilisent systématiquement. 