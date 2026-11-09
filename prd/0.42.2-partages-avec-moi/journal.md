# 0.42.2 — journal

## 9 nov. 2026

**Contradiction — le cache de 0.42 supposait des comptes partagés
immobiles.** Le compte `lms` changeait à chaque publication ; le Drive d'un
professeur change à chaque enregistrement, et `FileNode/changes` rend l'état
du compte entier, nœuds invisibles compris.

**Chemin écarté — mesurer chez un élève.** Ni Stalwart ni le relais du
socle ne notent de durées, les journaux de nginx ne se lisent pas sans
root, et un jeton au nom d'un membre est exclu. La cause se lit dans le
code ; la mesure se fera à l'écran de Sadik.

**Relevé.** Le relevé de la nuit à blanc : 914 nœuds dans `lms`, tous les
partages conformes, 3 s — le serveur n'est pas en cause.

**Relevé — à l'écran, un élève de MP*** (compte jetable dans les groupes
d'un élève de la classe, Playwright depuis la machine) : 11 comptes
partagés ; ouvrir *Files* 2,3 s et 157 requêtes, *Partagés avec moi*
1,1 s et 158 requêtes. Stalwart rend les 11 comptes en 190 ms, `lms`
(204 nœuds) en 44 ms : le serveur n'est pas en cause.

**Contradiction — chaque appel JMAP du navigateur fait deux allers-retours.**
La session annonce `/jmap/`, que Next redirige (`308`) vers `/jmap` ; le
relais n'a jamais servi que la seconde. Depuis un téléphone, chaque appel
paie deux fois la distance. Le relais rend désormais la session sans barre
finale (`rebaserLaSession`).

**Contradiction — chaque compte partagé coûte une dizaine d'appels au
chargement** (carnets, contacts, agendas, événements, fichiers) : de 6 à 11
comptes pour un élève depuis 0.42, lot 10.5.

**Contradiction — les racines du Drive du centre demandées vingt fois à
chaque chargement.** Chaque compte attend `racinesDuCentre()` avant de se
lire ; la réponse se gardait une minute, mais rien ne retenait une demande
déjà partie : dix comptes, deux lectures de la liste, vingt appels. Côté
socle, cache vide, chacun relisait l'arbre entier du Drive du centre ; ils
s'empilaient jusqu'à 1,4 s, et la liste attendait le dernier. Une seule
demande en vol, dans le navigateur et dans le socle.

**Relevé — le geste dans l'application était déjà rapide** pour l'élève :
*Partagés avec moi* 114 ms, un dossier de professeur 68 ms, une requête
chacun. La lenteur est celle du chargement de la page.

**Relevé — après les lots 2 et 3**, même élève, mêmes gestes : *Partagés
avec moi* au chargement, 84 requêtes au lieu de 158, 4 demandes des
racines au lieu de 60 ; le clic dans l'application, 105 ms. Le compte
jetable (boîte, identité, groupes de la classe, visites de l'audimat)
détruit et recompté.
