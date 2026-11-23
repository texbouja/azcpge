# 0.29 — Journal

## 4 oct. 2026

**Question — planches ou programme ?** Le draft dit « rédaction des planches
de colles » ; le programme de colle (0.28) est l'autre écrit de la semaine,
et le seul des deux à avoir un rappel. *Sadik* : le programme s'ajoute aux
tâches, et n'apparaît qu'en fin de semaine.

**Question — où loger l'écran ?** Le draft le place au SIS, dans *Le temps*,
après *Ma semaine* ; quatre des cinq tâches dues se font au LMS. *Sadik* :
au LMS, une section à elle titrée *Mes tâches*, l'entrée nommée *Liste des
tâches* ou *Liste*.

**Contradiction — les planches n'ont pas de rappel.** Le draft les met au
rang des quatre autres ; aucune tâche du socle ne les calcule. Leur calcul
s'écrit au lot 2, et le moment où une planche est due reste à trancher
(plan, § 7).

**Chemin écarté — une table des tâches dues, remplie par les rappels.** Elle
aurait vieilli en silence : un appel fait au SIS laissait la tâche ouverte
jusqu'au passage suivant. Les tâches dues se calculent à la lecture, par les
fonctions des rappels.

**Question — les quatre points du § 7.** *Sadik* : le programme du vendredi
19 h au dimanche soir ; les planches **la veille de la colle à 19 h**, non
au début de la séance — le professeur doit imprimer le sujet ; sept jours de
retard ; les tâches personnelles sans répétition ni priorité.

**Question — SIS ou LMS, de nouveau.** *Sadik* : l'appel est au SIS, la
ligne « tout au LMS » ne tient pas ; l'écran revient au SIS, dans *Le
temps*, après *Ma semaine*, comme le draft. Le passage d'un module à
l'autre au clic d'une tâche est à résoudre — s'il pose problème.

**Chemin écarté — l'écran au LMS** (tenu quelques heures, le 4 oct.) : la
majorité des tâches s'y fait, mais pas l'appel, et la liste est le pendant
de *Ma semaine*, qui est au SIS.

**Contradiction — le passage SIS ↔ LMS n'est pas un problème de
navigation.** Le rail y mène déjà par un lien du site, côté client, sans
recharger ; la session et le rail restent. Ce qui manque, ce sont les liens
qui ouvrent la fenêtre plutôt que l'écran, et le retour à la liste quand
elle se ferme (plan, § 3.4).

**Question — qui a l'écran.** *Sadik* : le professeur et l'élève. Les
élèves y auront plus tard leurs devoirs à rendre et le suivi du TIPE — hors
de ce chantier.

**Contradiction — la lecture de l'appel empruntait le fuseau de la base.**
`s.debut < now()` comparait un début mural à l'heure de la session (UTC),
contre la règle des heures. Sans effet aujourd'hui (Africa/Casablanca est à
UTC+0 dans tzdata 2026c), elle retarderait chaque rappel d'une heure à
UTC+1. Les bornes se calculent désormais en heures murales du centre.

**Contradiction — postgres.js relit une heure murale dans le fuseau du
processus.** Un paramètre que la base type `timestamp` passe par
`new Date(chaîne)` : `'2026-10-04 14:00:00'` devient 12:00 sous Node en
Europe/Berlin (la machine). Le conteneur tourne en UTC, la production n'est
pas touchée ; le défaut reste latent dans le code existant. Les lectures de
`lib/taches-dues/` passent leurs bornes en `::text::timestamp`, à l'abri.

**Chemin écarté — éprouver les rappels sur la base de production**, même à
blanc : refusé, et à raison. Une base jetable, montée des 105 migrations du
dépôt, a porté la comparaison avant/après des quatre rappels, sous UTC et
sous Europe/Berlin : mêmes séances, mêmes destinataires. Détruite ensuite.

**Chemin écarté — la recette sur `127.0.0.1:3095`.** La page de connexion
appelle l'identité à son adresse publique : depuis l'adresse locale, la
requête part d'une autre origine, le socle la refuse, et l'écran le dit
« mot de passe incorrect ». La recette passe par `https://az.mpstar.ma`,
comme un utilisateur ; les comptes de démonstration y reçoivent un mot de
passe le temps de l'épreuve, retiré ensuite avec leurs sessions.

## 11 nov. 2026

**Question — un professeur venu après la mise en service** (Sadik :
« Retire les rappels pour l'Appel et les Colles pour le prof TAIBI Mimoun.
Ceux datant d'avant la semaine du 2 nov., car c'est à partir de cette
semaine qu'il a commencé à utiliser la plateforme. ») *Mes tâches* ne
connaissait que la mise en service du centre (26 oct.) : la vue du mois,
dont la grille part du lundi 26 oct., lui réclamait encore la semaine
d'avant. Une mise en service par personne, `mise_en_service:<personne>`
dans `parametres`, la plus tardive l'emportant ; posée en SQL comme celle
du centre, aucun écran ne l'écrit. Taibi Mimoun : 2 nov. Elle borne toutes
ses tâches — appel, colles, mais aussi cahier et simulations — pour la
même raison ; la vue de direction du cahier, elle, garde la date du centre.

## 23 nov. 2026

**Question → réponse (Sadik) — les rappels passés des professeurs qui n'ont
pas commencé.** (21 nov. : « Pour tous les profs qui n'ont pas encore
commencé à utiliser effectivement la plateforme, retire tous les rappels »,
précisé : « Les rappels passés ».) Critère arrêté avec lui : au plus quatre
écritures tracées depuis la mise en service du centre (26 oct.). 19
enseignants, mise en service personnelle au 23 nov. ; les rappels à venir
restent. Lazrak Youssef, à zéro le 21, en était à dix le 22 : écarté.
