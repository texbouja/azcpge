# 0.20.1 — Journal

## 27 sept. 2026 — l'ouverture

**Question → réponse (Sadik).** Les changements du LMS qu'implique la
cohorte quittent 0.14 : 0.14 pose la notion (SIS), 0.20.1 l'applique au LMS,
qui vient chronologiquement après (0.20). Repris de 0.14 : son lot 5 et la
réserve du partage dans Stalwart (plan § 5).

## 27 sept. 2026 — lot 1, la mesure du partage

Mesuré sur des comptes jetables (un groupe tenant lieu de `lms`, un
professeur `tutor`, 34 élèves), détruits ensuite, annuaire recompté (292).
Doc lue d'abord : RFC 9670 (`shareWith`, `Id[String[Boolean]]`), la page
*Sharing* de Stalwart, `describe Sharing` sur l'instance.

**Relevé — la limite.** `maxShares: 32` par nœud, **auteur compris** : 32
destinataires passent, le 33ᵉ est refusé (« Maximum number of shares per
item exceeded »), à la création comme à l'ajout. Le réglage est modifiable
(`Sharing.maxShares`, mutable ; défaut 10).

**Relevé — le coût d'un mouvement.** Arrivée ou départ = un patch de clé
(`shareWith/<principal>`), 15 à 45 ms ; les autres destinataires restent.
Dix publications se mettent à jour en un seul `FileNode/set`. Un patch sur
une clé absente est accepté. Un élève en lecture ne repartage pas (refusé).

**Contradiction — un départ ne retire pas l'accès aux pièces.** Stalwart
**recopie le partage du parent dans chaque nœud créé sans partage
explicite**, et les droits d'un nœud sont les siens **plus ceux de son
parent immédiat — un niveau, pas davantage**. Retirer un élève du dossier
d'une publication lui laisse les pièces posées pendant qu'il y figurait :
e01 lit et télécharge encore `enonce.txt` (200) à 0, 3 et 15 s. Une pièce
posée avec un partage explicite (l'auteur seul) ne porte pas la copie et
suit le dossier : retirée, rendue avec lui. Un nœud à deux niveaux sous le
dossier n'en hérite plus rien.

**Contradiction avec 0.20 (latent).** `retirerPublication` et la correction
des classes réécrivent le partage du seul dossier. Une pièce ajoutée
(`ajouterPieces`) à une publication **déjà visible** garde ses lecteurs
après un retrait. Relevé en lecture sur `lms` (83 nœuds) : aucune pièce
dans ce cas aujourd'hui — les onze partages propres sont voulus
(`entrees/<groupe>`, « Livret d'été »).

**Question → réponse (Sadik, le même jour).**
- Partage à une cohorte : **élève par élève** — chaque membre est
  destinataire du dossier ; `maxShares` reste à 32, soit ≈ 29 élèves par
  cohorte (auteur et `direction@` compris). Écartés : relever `maxShares`
  (réglage global, calendriers et carnets compris) ; un groupe Stalwart par
  cohorte (plan § 4).
- Le défaut latent de 0.20 se corrige **maintenant**, avant 0.20.1 : une
  pièce ajoutée se pose avec un partage explicite (titulaire, écriture), et
  les lecteurs ne vivent que sur le dossier. Aucune pièce en place n'étant
  touchée, rien à reprendre dans `lms`.

## 27 sept. 2026 — lot 2, Mes cohortes

**Tranché sans question.**
- *Mes cohortes* : les cohortes qu'on a formées **ou qu'on encadre** ; la
  direction (`consulter_tout`) les voit toutes, sous l'entrée « Cohortes ».
- Former est un geste de qui publie. Corriger : le créateur, la direction,
  un encadrant quand la cohorte donne `editer` aux encadrants. Retirer : le
  créateur et la direction seulement.
- Les séries proposées sont celles du professeur, et celles des cohortes
  qu'il encadre ; la correction lit parmi toutes les séries des professeurs
  (celle d'une cohorte qu'on encadre est à son créateur).
- La portée `{ genre: 'cohorte' }` (le fil d'une cohorte) va au lot 3 : sans
  publication adressée à une cohorte, elle n'aurait rien à montrer.

## 27 sept. 2026 — la limite des destinataires, le terme d'une cohorte

**Question → réponse (Sadik).**
- Contourner `maxShares` : **remplacer une classe entière par sa promotion**
  (une entrée au lieu de ses élèves), **et** faire du plafond une valeur
  **réglable**, 42 pour az.mpstar.ma — la plateforme peut être déployée
  ailleurs. Réglée depuis l'administration de Bulwark si elle y a accès,
  sinon par l'`admin@` natif de Stalwart. Revient sur la réponse du lot 1
  (32, inchangé).
- Écartés : répartir les destinataires entre dossier et pièces ; servir les
  fichiers par le socle. Et un groupe Stalwart par cohorte, déjà contraire
  au plan § 4 : Sadik craint en outre qu'en détruire un emporte tout,
  documents compris.
- **Au terme d'une cohorte** : elle continue d'exister, **archive en
  lecture seule pour tout le monde**. Les élèves continuent de consulter.
  Elle le peut parce qu'elle vit hors de l'annuaire Stalwart.

**Relevé (pour la voie réglable).** `x:Sharing/get` rend le singleton
(`id: singleton`, `maxShares: 32`). Le rôle maison `admin`, celui qui ouvre
le tableau de bord de Bulwark, porte `sysSharingGet` et
`sysSharingUpdate` : le réglage passe par Bulwark, au nom de qui agit, sans
l'`admin@` natif. Qu'il s'applique sans rechargement reste à mesurer.
Un professeur n'a pas `sysSharingGet` : le LMS connaît la limite par le
refus de Stalwart, qui la nomme (« max: N »).

**Question → réponse (Sadik, le même jour) — le terme d'une cohorte.**
1. Périmée, la cohorte passe **en lecture seule**, auteur compris : elle
   cesse de produire du trafic (écritures, avis).
2. **Comme Google Classroom** : le créateur peut rouvrir une cohorte
   archivée, et reprendre ou modifier l'une de ses publications.
3. **On est membre d'une cohorte pour la vie** — au sens de la plateforme :
   jusqu'à une éjection par une autre procédure (quitter le centre). Un
   changement de classe n'y touche pas.

**Tranché sans question.** Dans Stalwart, le titulaire **garde** `TOUT` sur
les dossiers d'une cohorte archivée : la lecture seule se tient dans le
LMS. Le lot 10 de 0.20 a mesuré qu'un titulaire absent du partage d'un
nœud n'en reprend plus la main — le créateur ne pourrait plus rouvrir. Les
collègues en écriture, eux, passent en lecture.

**Question → réponse (Sadik, précision).** Le point 2 ne renie pas le 1 :
une cohorte passée son terme est **définitivement** en lecture seule. Le
créateur l'ouvre pour **reprendre** une de ses publications — la copier,
et modifier la copie, dans une cohorte ou un cours vivants (la
« réutilisation » de Classroom). Rien ne se réactive.

**Chemin écarté — le titulaire garde `TOUT` dans Stalwart.** Tranché plus
haut pour que le créateur puisse rouvrir ; sans réouverture, la raison
tombe. Tout le monde passe en lecture dans Stalwart, titulaire compris
(il lui faut lire pour reprendre) : la lecture seule vaut aussi dans
Fichiers. `admin`, membre de `lms`, garde la main par appartenance.

**Question → réponse (Sadik).** La modale du lot 2 corrige une cohorte
passée sa fin, et pourrait la repousser — une réouverture. Le lot 5
s'adapte : la correction se refuse passé le terme, et « Clore », sans
retour, se confirme.

## 27 sept. 2026 — lot 3, publier à une cohorte

**Tranché sans question.**
- On publie à une cohorte **depuis son fil** (une entrée par cohorte dans
  la barre) ; le formulaire d'un cours ne propose pas de cohortes.
- La publication d'une cohorte seule prend la matière de la cohorte, sinon
  la première de l'auteur (comme l'espace de tous les professeurs).
- Viser une cohorte : l'avoir formée, ou l'encadrer avec `editer` ; de
  l'année, et avant son terme.
- Les membres **lisent** ; `droit_membres = editer` n'ouvre rien de plus
  pour l'instant. Les encadrants lisent, et écrivent si la cohorte leur
  donne `editer`.
- Ni avis par courrier, ni repère « nouveau » pour les cohortes : l'un et
  l'autre sont tenus par classe. À reprendre si Sadik les veut.
- Une cohorte visée ne se retire pas (`RESTRICT`) : 409 `cohorte_employee`.
- La direction n'a pas d'entrée par cohorte dans la barre : elle les voit
  sous « Cohortes ».
- Trop de destinataires à la création : ni ligne, ni dossier ne restent.

**Relevé.** Sur la base réelle (transaction annulée), une cohorte de
MP1 entière + 2 élèves de MP2 + 1 encadrant se partage en 4 entrées au lieu
de 31 : `mp1-2026`, deux élèves, l'encadrant en écriture.

## 28 sept. 2026 — « Activités »

**Question → réponse (Sadik).**
- Dans le LMS, le mot visible est **« Activité »** : il dit mieux à quoi
  sert une cohorte, et ne déroute pas. Le code et la base gardent *cohorte*
  (`AGENTS.md`) ; *Groupes* reste le nom des officielles dans le SIS.
- Plus de section « Autres » pour le seul *Mes cohortes* : il devient
  **Actives**, dans la section **Activités**, avec un module **Archives**
  qui liste à part les activités passées leur fin.

**Tranché sans question.**
- Section *Activités* : Actives et Archives pour qui en forme (et la
  direction), puis le fil de chaque activité vivante. Une archive n'a pas
  d'entrée : son fil s'ouvre depuis Archives. La direction n'a pas
  d'entrée par activité.
- L'élève a Archives dès qu'il en a une, lue dans ce que la barre sait :
  la route de gestion ne lui est pas ouverte (elle porte les noms de tous
  les élèves).
- « Autres » reste pour *Partagés avec moi* et *Administration*.
- Adresses : `/lms/activites`, `/lms/archives`, `/lms/activite/<id>`.

## 28 sept. 2026 — lot 4, le plafond réglable

**Contradiction — une valeur posée n'est pas une valeur appliquée.**
`x:Sharing/set` (`maxShares: 42`) répond `updated`, et `x:Sharing/get`
relit 42 ; mais Stalwart refuse encore au-delà de 32 (« max: 32 »), sur des
comptes jetables. Il faut l'action `ReloadSettings` (`x:Action/set`,
`describe Action`), comme `UpdateApps` pour le tableau de bord. Après elle :
auteur + 41 acceptés, le 43ᵉ refusé (« max: 42 »). La pose et le
rechargement vont ensemble dans `poserPlafond`.

**Relevé.** 42 est posé sur az.mpstar.ma (28 sept.), par le code du lot, au
nom de `admin@`. Comptes jetables détruits, annuaire recompté (292).

**Tranché sans question.** Le réglage vit dans *Server Settings* du
tableau de bord de Bulwark, section *Sharing* : ce tableau est en anglais,
sans traductions, comme ses voisins. Un compte sans `sysSharingUpdate` y lit
« set it with the Stalwart administrator ».

**Relevé — pas de jetable administrateur.** `admin@` ne peut pas créer un
compte au rôle maison `admin` (« not authorized to grant permissions » :
le rôle porte des permissions de calendrier qu'`admin@` n'a pas). La preuve
de l'écran simule la session d'administration ; la lecture réelle (42) est
faite par le même module.

## 28 sept. 2026 — lot 5, l'archive

**Question → réponse (Sadik).** Au terme, la lecture seule dans Stalwart se
pose **au prochain geste** : à la prochaine visite de l'auteur dans le LMS,
en son nom. Écartés : une clé déléguée jusqu'au terme (une année de vie,
cinq clés par compte) ; le LMS seul (l'auteur garderait la main dans
Fichiers).

**Tranché sans question.** « Clore » fait d'aujourd'hui le dernier jour :
l'archive — LMS et Stalwart — commence demain. Une activité qui commence
aujourd'hui ne peut finir hier.

**Relevé (comptes jetables, détruits, annuaire 292).** L'auteur rabat lui-même
son partage en lecture, sur le dossier et ses enfants ; ses pièces ne se
renomment plus ; l'élève lit et télécharge ; `admin` garde la main. **Reste
un résidu** : l'auteur peut encore ajouter un fichier au dossier archivé,
qui hérite des droits de la catégorie (un niveau). Le LMS ne montre que ce
qu'il a posé ; l'ôter demanderait de déplacer le dossier hors de portée de
l'auteur, ce que seul `admin` peut.

**Relevé (base réelle, transaction annulée).** Se rabat la publication dont
toutes les activités sont passées leur fin ; ni celle d'une activité
vivante, ni celle qui vise aussi une vivante ; rien le jour même de la fin ;
rien deux fois (`partage_archive_le`, migration 0070).

## 28 sept. 2026 — la clôture

**Question → réponse (Sadik).** 0.20.1 se clôture : lots 1 à 5 faits.
Tag `v0.20.1`.
