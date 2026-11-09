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
