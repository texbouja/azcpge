# Audit de la migration vers Better Auth
La migration vers Better Auth a laissé des séquelles non prévues par le plan du chantier. Certaines se sont déjà manifestées, d'autres sont peut être dormantes et risquent de mordre au moment où on ne s'y attend pas. 

**Exemple** : le changement d'application ramène vers l'écran de connexion car la plateforme continue de chercher ses autorisations de session auprès de stalwart. 

Faire un audit complet de la consistance des points d'entrées des applications, de leurs gestion de session et de stockage. Contrôler tous les points sensible en rapport avec l'identité. 

**Un point positif de la migration** : la plateforme a maintenant une meilleure gestion de localstorage. Avant elle ne retenait pas le dernier écran actif avant de quitter la session ou de changer d'application. Maintenant si. 