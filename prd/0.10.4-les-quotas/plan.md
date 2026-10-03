# 0.10.4 — Les quotas

Deuxième chantier de l'ordre tiré de l'audit 0.40 (synthèse, § 8 ; relevé,
F1 à F5). Dans la dizaine de l'infrastructure, après les sauvegardes
(`0.10.3`) : c'est la garde du stockage, prolongée jusqu'à la personne.

## 1. Où on en est

- **Un garde-fou est posé depuis le 3 oct.** (0.40) : dans Stalwart, un
  plafond par compte, **courrier compris** — 500 Mo par élève, 1 Go par
  professeur ou colleur, aucun pour le staff, 40 Go pour le Drive du
  centre. Un élève ne peut plus remplir le disque.
- **Mais un compte créé depuis n'en reçoit pas** : rien ne le pose à
  l'inscription.
- **Et la cible de Sadik n'est pas celle-là** : 250 Mo par élève, 1 Go par
  professeur ou colleur, **hors courrier, *Files* compris**, le staff sans
  quota. Stalwart ne sait pas la tenir seul : il ne compte que des octets
  par compte, courrier et fichiers mêlés, et toutes les pièces du LMS vivent
  dans un seul compte, le Drive du centre (0.40, F2).

## 2. Ce que le chantier fait

**Le garde-fou de Stalwart, posé à chaque compte.** L'inscription d'un élève
ou d'un professeur pose son plafond ; un changement de statut le corrige.
Chaque nuit, un passage rattrape les comptes qui en manqueraient.

**Le quota de chaque personne, compté par le socle.** Ce qu'une personne a
déposé par l'application :

| ce qui compte | où il vit |
| --- | --- |
| ses fichiers personnels (*Files*), scans compris | son propre compte |
| les pièces qu'elle a déposées au LMS (publications, planches, cahier) | son dossier dans le Drive du centre |

Le courrier ne compte pas : il reste borné par le garde-fou de Stalwart.

**Le refus, au moment du dépôt.** Tout dépôt passe par le socle — le
relais vers Stalwart pour *Files*, les écrans du LMS pour les pièces. Un
dépôt qui ferait dépasser le quota est refusé, et l'écran l'explique : la
place prise, la place permise. **Une publication du LMS qui dépasserait est
refusée entière** — une publication à moitié jointe tromperait les élèves —,
et **l'administration en est prévenue** : le besoin d'un professeur est
peut-être légitime (Sadik, 3 oct.).

**La place prise, sous les yeux de chacun** : la jauge que le rail de
navigation montre déjà (`StorageQuotaCircle`), avec son avertissement à
80 %, compte désormais ce quota-là — 120 Mo sur 250 —, et non plus la boîte.

**Un module des plafonds dans la console d'administration**, que `sisadmin`
est seul à ouvrir : les plafonds des élèves et des professeurs ; un plafond
propre à une personne, pour le professeur dont le besoin est légitime ;
qui approche de son plafond, qui l'a atteint, qui a été refusé.

**Un élève ne dépose plus dans le Drive du centre.** Aujourd'hui, quiconque
y entre peut y déposer à l'aveugle (0.21 ; 0.40, F3) ; les pièces du LMS y
entrent par les écrans des professeurs. Le relais refusera à un élève toute
écriture dans ce compte.

**Réglable sans reconstruire l'image** : les plafonds vivent en base, et
le socle les relit à chaque dépôt ; on les change dans le module.

## 3. Ce qu'on ne fait pas

- Le courrier n'entre pas dans le quota du socle.
- Pas de quota pour le staff, ni pour la direction ni pour l'administration
  (Sadik, 3 oct.) ; leur garde-fou Stalwart reste absent.

## 4. Tranché (Sadik, 3 oct.)

1. **Prévenir avant le plafond** : la jauge existante le fait déjà, à 80 %.
2. **Le professeur qui dépasse** : refuser, expliquer, prévenir
   l'administration ; un plafond propre à la personne, dans la console
   d'administration — et, tant qu'à faire, un module complet des plafonds.

## 5. Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — le garde-fou à chaque compte | l'inscription pose le plafond de Stalwart ; un changement de statut le corrige ; le rattrapage de la nuit |
| 2 — compter | la place prise par chaque personne, *Files* et dossier du LMS ; les plafonds dans la configuration du centre |
| 3 — refuser | le dépôt de trop refusé, au relais et aux écrans du LMS ; l'élève hors du Drive du centre |
| 4 — montrer | la jauge du rail sur ce quota ; l'explication du refus ; l'avis à l'administration |
| 5 — le module des plafonds | dans la console d'administration : plafonds par statut, plafond propre à une personne, qui approche, qui a été refusé |
| 6 — recette | un élève et un professeur jetables, un dépôt de trop refusé, sur téléphone et sur poste |
