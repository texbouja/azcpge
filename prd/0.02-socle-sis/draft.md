# Repenser SIS
Une hyptothèse fondamental sur ce que peut faire stalwart s'est avérée fausse. Elle impactait en profondeur le plan de msie en place de SIS et son exécution. 

À la lumière de la découverte que stalwart est très capable dans le gestion des rôles et posède une implémentation RBAC assez solide, il faut revoir la démarche depuis le début. 

# Points de refexion directeurs
- vu les capacités de stalwart il devient le détenteur des rôles, son annuaire décide de que peuvent faires les utilisateurs. Ce ne sera donc plus sis qui définira les droits des utilisateurs. 
- les rôles stalwart sont à inventer. Un examen munitieux des droits à accorder aux différents rôles. Un élève aura peut être moins de droits que ce que le role natif User permet de faire alors que staff et supperstaff en auront plus. En ce sens, Le RBAC stalwart emprunte tout ce qu'il peut à celui qu'assurait cpegsis.    
- les premissions SIS pures qui ne sont pas garanties par le RBAC stalwart doivent résider sous forme d'ACL local dans la base SIS (qui peut éditer un emploi du temps par exemple). 
- cpgesis ne contribue plus que par la logique métier. L'import de donnée depuis sa base est traité à part conformément aux nouvelles exigences. 
- **point rejeté** -- au stade où en est le projet, même l'annuaire stalwart peut migrer vers PostgreSQL (support natif dans stalwart). Cela simplifiera éventuellement l'intégration avec SIS en n'adoptant qu'une seule base. À vérifier, stalwart impose-t-il un format rigide des les schemas qui excluerait l'intégration d'autre champs propre à SIS et aux données de production.  
- Bulwark, doit être réaximiné pour étendre ses capacités. Un éditeur d'attribut serait par exemple le bienvenu. Un écran qui permet de nommer et de fixer les propriétés d'un compte. Pour un centre de prépas disposer d'une fiche plus complète dans l'annuaire des élèves serait la bienvenue : numéro de téléphone, adresse email secondaire, adresse, moyenne du bac, statut actuel (première année, 3/2, 5/2)... Non seulement bulwark doit offrir l'opportunité d'intégrer une liste d'informations préétablie au niveau développement, il doit à travers son interface d'administration propre, permettre à l'admin de définir d'autres attribus pour mieux correspondre aux besoinx du centre.  
- une fonction d'import CSV dans l'écran d'ajout des utilisateurs serait aussi un atout ; 

## Poser le plan 
Chacune de ses pistes représente peut être un chantier en elle même. Tout doit être confronté aux capacités réelles et documentées de Stalwart/Bulwark avant d'écrire le plan. Le plan doit être décomposé en lots, chaque lot en tâches spécialisées. Les tâches doivent comporter des détails techniques qui permettront à un modèle avec une mémoire de contexte limitée (200k) de l'éxécuter sans avoir à compacter fréquement. Les détails technique éviteront aussi les mauvaises surprises comme découvrir qu'une fonctionnalité présumée est absente ou qu'elle n'a pas été assez bien préparée dans les tâches précédentes.  
  
## La source de l'information  

La page doc de stalwart https://stalw.art/docs, voire https://stalw.art/docs/development/. Elle sont très fournies. N'hesites pas a y faire des recherches ciblées. Mais une doc peut être obsolète par endroits donc toujours confronter les infos tirée au binaire installé. L'existence des rôles dans l'annuaire stalwart confirme à quel point on partait dans une mauvaise direction avant et confirme qu'une consultation attentionnée de la doc peut nous éviter des détours inutiles et non objectifs.

Si tu veux décomposer prd 0.02 en plusieurs autres prd, je ne serai pas contre. Je prioritise la robustesse à la rapidité d'avancer. 

 

    