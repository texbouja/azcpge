# 0.03.7 — Les calendriers suivent

Sadik, 29 oct. 2026 : « Les colles ne sont plus visibles dans le
calendrier Bulwark. » Puis : « Initialement c'est diffuseur@mpstar.ma qui
était chargé de diffuser les événements SIS dans Bulwark Calendar. Je ne
vois plus son calendrier dans la sidebar de Calendar. Il y avait une raison
pour ne pas faire entrer les profs dans les groupes de classe. Un prof de
math n'a pas besoin de voir tout ce que publie le prof de français, ni en
être notifié. »

## 1. Ce qui s'est passé

- **0.03 (19 sept.) a retiré `diffuseur@`** (« chacun publie en son nom ») :
  le temps se publie dans le calendrier du **groupe de la classe**
  (`mp1@`…), par *Emploi du temps › Publier*. Les calendriers de
  `diffuseur@` — « Emploi du temps — MP1 », « Centre »… — restent, figés au
  20 sept., partagés aux professeurs, non abonnés : hors de la barre.
- **Les groupes de classe ne portent que les élèves** (34 professeurs, 0
  dans un groupe de classe) : un professeur n'atteint aucun calendrier de
  classe. Il ne voit plus rien dans Calendar depuis le 20 sept.
- **0.03.3 (24 oct.) recalcule les colles seules** (vacances,
  reprogrammation, intégration automatique), mais la publication restait un
  geste : les calendriers ont décroché. Relevé du 29 oct. : ECS1 et ECS2
  publiées le 27 à 15:58 et 16:09, leurs colloscopes posés à 16:17 — **aucune
  colle** au calendrier ; MP et MPSI publiées le 24 à 13:14 — des colles **de
  septembre**, salles périmées (TAIBI G9 : « Salle MP* » au calendrier,
  « Salle 14 » en base).

## 2. Les arbitrages (Sadik, 29 oct.)

| question | choix |
| --- | --- |
| ce que voient les professeurs | **le calendrier de leurs classes**, partagé en lecture aux professeurs affectés et aux colleurs de la classe — ni courrier, ni avis : le partage ne donne que le calendrier (c'est ce que faisait `diffuseur@`) |
| la tenue à jour | **automatique** : tout geste qui recalcule des séances ou des colles republie le calendrier des classes touchées. *Publier* reste, pour forcer |
| `diffuseur@` | **ses calendriers se retirent**, une fois le partage en place |

## 3. Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — **republier** | les neuf classes republiées ; `scripts/republier-les-calendriers.ts`, au nom de `sisadmin@` |
| 2 — **le partage aux professeurs** | chaque calendrier de classe partagé en lecture à ses professeurs et colleurs, abonné pour eux ; tenu chaque nuit, comme les rôles |
| 3 — **la republication automatique** | les routes qui recalculent (règles, périodes, devoirs, colloscope : intégration, semaine, publication, bornes) republient après la réponse, au nom de qui agit |
| 4 — **`diffuseur@` retiré** | ses calendriers supprimés, après sauvegarde |
| 5 — **recette** | un élève, un professeur, un colleur extérieur : leurs colles au calendrier, au téléphone et au bureau |
