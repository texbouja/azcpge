# 0.80 — L'audimat

## Ce qu'on veut

Savoir comment la plateforme est fréquentée : quelles parties (Mur, LMS,
SIS, Messagerie, Fichiers, Calendrier…), quels écrans, quelles pages, à
quelles heures, par quelles populations, et par qui. Le bilan du 21 oct.,
tiré à la main des journaux du serveur, ne rattachait qu'un tiers du trafic
à une personne : la mesure doit venir de la plateforme elle-même.

## La section Gestion

Le SIS gagne une section **Gestion**, après *Scolarité*. Elle reçoit :

- **Réclamations** et **Journal**, qui quittent *Scolarité* sans rien
  changer d'autre (mêmes droits, mêmes adresses) ;
- **Audimat**, l'écran neuf.

Une section dont aucun écran n'est permis ne se montre pas : un professeur
ne voit pas *Gestion*, la scolarité y voit *Réclamations*.

**Audimat se lit par sisadmin@ et les superStaff**, et par personne
d'autre. Il ne s'y écrit rien.

## Ce qui se mesure

Chaque écran ouvert dans la plateforme, partout où passe le socle : son
adresse (« page par page »), la partie à laquelle il appartient, la personne
qui l'ouvre, l'heure, l'appareil (téléphone ou poste) et le navigateur. Le
temps passé se déduit de l'écart entre deux écrans.

**La personne ne sort jamais de la plateforme en clair** (Sadik, 21 oct.) :
l'outil de mesure ne reçoit qu'un identifiant opaque. Seul l'écran Audimat
fait le lien avec un nom, et il est réservé aux deux rôles ci-dessus.

Ne se mesurent pas :

- ce qu'un administrateur ouvre **en « voir comme »** : ce serait compter
  la personne regardée pour une visite qu'elle n'a pas faite ;
- les comptes de **démonstration** ;
- le **contenu** des applications servies à leur propre adresse (Overleaf,
  JupyterLite, OnlyOffice) : on compte leur ouverture depuis la plateforme,
  pas ce qu'on y fait.

## L'écran Audimat

Une période (jour, semaine, mois, trimestre, ou des bornes), puis :

- les **chiffres de la période** : personnes, visites, écrans vus, temps
  passé, comparés à la période précédente ;
- la **fréquentation dans le temps**, heure par heure ou jour par jour ;
- la **répartition par partie** de la plateforme ;
- les **écrans** (un écran = une adresse dont les identifiants sont
  effacés : « un cours du LMS ») et, en dépliant, les **pages** ;
- les **populations** : par rôle, par classe ;
- les **personnes** les plus actives, et le parcours d'une personne.

Le filtre de l'écran est le champ à critères cumulables des autres écrans
(partie, écran, rôle, classe, personne).

## L'outil

**Umami 3.4.0** (17 sept. 2026), outil libre de mesure d'audience, plutôt
qu'un outil maison : il garde les visites, calcule visites, durées,
rebonds et appareils, et répond par une API que l'écran Audimat interroge.

Il est posé **pour la plateforme seule** :

- dans un conteneur, avec **sa propre base**, à côté de celle du SIS et non
  dedans ;
- **sans adresse publique** : ni sous-domaine, ni tableau de bord ouvert.
  Seul le socle lui parle, sur un réseau fermé d'où rien ne peut sortir
  vers Internet ;
- **toutes ses sorties coupées** (télémétrie, recherche de mises à jour,
  icônes de sites, géolocalisation téléchargée), et l'image fouillée avant
  la pose ;
- **sans son script de suivi.** Les bloqueurs (Privacy Badger, uBlock)
  coupent ce script, et une mesure coupée chez l'usager ne mesure rien :
  c'est le socle qui note l'écran ouvert et le transmet lui-même ;
- sa base part avec **la sauvegarde de la nuit**.

## Les lots

1. **La section Gestion** — Réclamations et Journal y passent ; l'entrée
   Audimat et ses droits (sisadmin@, superStaff).
2. **Umami posé** — la base, le conteneur, les sorties coupées, le compte
   d'administration d'origine remplacé, l'accès du socle ; la sauvegarde de
   la nuit.
3. **La collecte** — chaque écran ouvert est noté et transmis.
4. **L'écran Audimat** — au poste et au téléphone.

## La conservation

**Vingt-cinq mois** (Sadik, 21 oct.) : de quoi comparer deux années
scolaires consécutives. Au-delà, les visites s'effacent ; Umami n'efface
rien de lui-même, la plateforme s'en charge.

## État (21 oct. 2026)

Livré tel que prévu, lots 1 à 4, le jour même. Deux écarts :

- Umami a **sa propre base**, et non une base dans le serveur du SIS : elle
  seule pouvait vivre sur un réseau fermé (journal).
- Les tranches vides de la courbe sont remplies par la plateforme : Umami
  ne rend que les heures où quelqu'un est venu.

Les premières visites réelles arrivent depuis la mise en ligne de la
collecte : onze personnes le premier après-midi.
