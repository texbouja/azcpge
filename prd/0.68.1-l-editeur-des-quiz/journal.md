# Journal — 0.68.1 l'éditeur des quiz

## 18 nov. 2026

**Contradiction** : le changement de type « perd toutes les questions
éditées », selon Sadik. La recette du 18 nov. (compte de recette, quiz
jetable) montre la perte des **choix** de la question changée, pas des
autres questions : *Choix unique* → *Choix multiple* vide les choix, et le
retour à *Choix unique* ne les rend pas. Aucune autre question n'a bougé
(24 avant, 24 après, énoncés intacts).

**Contradiction** : le battement de *Essayer* n'apparaît pas en deux
minutes d'inactivité, ni sur un focus, un changement de visibilité ou un
redimensionnement (navigateur headless). La cause est dans le code :
`LmsApp` s'abonne au store d'authentification entier, le jeton se
renouvelle environ toutes les 14 minutes, et `Essai` reconstruit à chaque
rendu une définition que `SurfaceSurveyJS` prend pour nouvelle.

**Chemin écarté** : un rendu élève maison (nos composants, SurveyJS gardé
pour la seule correction au serveur). Il donnerait la maîtrise complète de
l'apparence, mais il réécrit ce que SurveyJS fait nativement (validation,
classement, échelle, navigation au clavier), contre la règle de délégation
(14 oct.). On habille d'abord SurveyJS à la charte (couche 3). Ce chemin
se rouvre si l'habillage ne suffit pas.

**Question** (à Sadik, 18 nov.) : la section *Quiz* donne une entrée par
cours au professeur et à l'élève. La direction voit tous les cours du
centre : une entrée par cours ferait plusieurs dizaines de lignes. Elle
garde donc, en attendant, l'écran où le cours se choisit en tête, dans
*Cours*. Faut-il lui donner la liste entière, ou une entrée par classe ?

**Réponse** (Sadik, 18 nov.) à la question de la direction : « la question
ouverte est résolue par la proposition Paramètres/LMS : la rubrique du
cours s'ajoute à Quiz si le prof l'active dans ses paramètres ». La
direction suit la règle commune (0.68.2).
