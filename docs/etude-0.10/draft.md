# Prospection pour une nouvelle architecture

L'architecture actuelle est trop lourde et trop contraignante avec des problèmes non encore résolus. Un serveur d'authetification (Authentik) qui pose son autorité sur les différentes applications du projet.

Outre les problèmes d'authentificatiion se pose aussi le problème de communication entre Bulwark et les aplications maison (pour l'instant cpgesis).

Je cherche d'autres voies :
- ne plus utiliser le docker officiel de Bulwark ;
- reprendre le dépôt dev de Bulwark, et poser cpgesis et cpgelms comme le sont les modules courrier, calendrier, contacts et files de Bulwark. Les 'applications' maison vivent dans le même conteneur que Bulwark, et coopèrent avec lui par des voies plus directes.
- Une image docker custom est construite localement et ensuite déployée.

Les avantages :
- plus besoin d'Authentik, c'est Bulwark qui gère l'authetification par ses propres moyens.
- Stalwart est posé selon les schemas prévus par Bulwark
- Overelaf CEP devient une application autonome et gère sa propre authentification et ses propres utilisateurs.
- la communication de cpgesis est plus simple, elle peut directement accéder au clandrier stalwart en utilisant les même canaux que le calendrier Bulwark. Les créateurs d'événements cpgesis et le calendrier bulwark communiquent directement avec stalwart et les deux tirent leurs données de la même source.
- il faudra poser l'infrastructure SIS usuelle (rôles surtout) qui sont inconnues dans stalwart et mapper les structures similaire (une classe SIS se mappe en un groupe stalwart).
- se pose la question de l'authentification Bulwark qui ne connait peut être pas la notion de rôle. Les rôles gèrent les droits d'accès. Une matrice de transition parallèle à laquelle Bulwark reste indifférnet peut être.
- Bulwark a déjà un mécanisme de construction pwa en place. Les notifications push y sont gérées. Intégrer cpgesis et cpgelsm dans l'image permettra de les rendre disponibles dans le pwa.

## Problèmes d'authentification dans e projet en cours :
- une deconnexion de l'une des applications (par son menu propre) ne tue pas vraiment la session : si on se déconnecte par Authentik et on se reconnecte avec un autre compte et ensuite vers l'application on se retrouve avec l'ancien compte. Situation vraiment critique et claude n'a pas su la résoudre.
- Authentik à une version commerciale et certaine fonctions sont derrière le mur de payement. On ne sait jamais ce qui nous sera retiré.

