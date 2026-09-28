# 0.20.1 — Les cohortes du LMS : exécution des lots

Écrit pour le modèle qui exécute. **Le plan fait foi.** Lire d'abord
`AGENTS.md`, `prd/0.14-les-cohortes/plan.md`, `lots.md` (§ A à C : règles
du dépôt et du chantier, qui valent ici), `journal.md` ; puis ce plan.
**Prérequis : 0.14, lot 1 livré.** Bloc de fin : `Chantier: 0.20.1`.

## Lot 1 — mesurer le partage dans Stalwart *(clos)*

Mesuré et répondu le 27 sept. (journal) : partage élève par élève,
`maxShares` à 32 ; le défaut latent de 0.20 corrigé (`3def1a83`).

1. Doc de Stalwart 0.16.19, puis serveur posé (`stalwart-cli describe`) :
   partager un dossier de Files (compte de ressource `lms`, 0.20 § 8) à une
   liste de comptes ; ce qu'il en coûte quand un membre arrive ou part.
2. Consigner au journal, présenter à Sadik, **attendre sa réponse**.

## Lot 2 — Mes cohortes *(clos)*

Livré (`eab2b8aa`, `8d9014a0`) : vu en ligne, téléphone et poste — entrée
« Mes cohortes », modale « Nouvelle cohorte » (Soutien seul, matière,
animateurs), la cohorte d'un collègue se clôt sans pouvoir se retirer. La
portée `{ genre: 'cohorte' }` passe au lot 3 (journal).

**Se montre** : dans le LMS, *Mes cohortes* ; le professeur en forme une
(nature, période, classes, élèves filtrés par le nom), la corrige, la clôt.

1. `cohortes.origine = professeur` (0.14, lot 1) ; droits réglés par le
   créateur, `superStaff` ajoute et retire.
2. Barre du LMS (`lib/lms/barre.ts`, `components/lms/lms-sidebar.tsx`),
   `acteurDe` (`lib/lms/acces.ts`), une portée `{ genre: 'cohorte' }`
   (`components/lms/types.ts`, `lms-app.tsx`).

## Lot 3 — publier à une cohorte *(clos)*

Livré (`e4a87b97`, `9e1c9d9b`, `ebc03694`), migration 0069 passée. Vu en
ligne, téléphone et poste : entrée « Cohortes » et fil de la cohorte ;
Publier envoie `cohorteIds` sans classe ; le refus dit « Plus de 42
destinataires » ; l'élève lit le fil, sans Publier ; le fil d'une cohorte
étrangère rend 404. Repli mesuré sur la base : 31 personnes → 4 entrées.

**Se montre** : une publication s'adresse à une ou plusieurs cohortes, sa
catégorie inchangée ; leurs élèves la voient, et eux seuls.

1. `lms_publications_cohortes` (`publication_id`, `cohorte_id`) à côté de
   `lms_publications_classes` (`lib/lms/publications.ts`,
   `app/api/lms/publications`, `cours`).
2. Le partage selon le plan § 3 bis : élève par élève au dossier, les
   pièces à partage explicite ; une classe entière cède la place à sa
   promotion. Au-delà du plafond, le refus de Stalwart (« max: N ») se dit
   à l'auteur, avec la limite.
3. Tests d'attaque : un élève hors cohorte ne lit pas la publication (404).

### 3 bis — « Activités » (28 sept., journal) *(clos)*

Livré (`7947b409`) : vu en ligne, téléphone et poste — barre « Activités |
Actives | Archives | Soutien A », sans « Autres » ; Actives sans l'archive,
Archives sans crayon ni création ; l'archive s'ouvre sans Publier ; l'élève
a Archives et ses fils.

**Se montre** : dans la barre du LMS, la section **Activités** — Actives
(l'ancien *Mes cohortes*), Archives, puis le fil de chaque activité
vivante ; plus de « Autres » pour lui seul. Le mot *cohorte* ne paraît plus
dans le LMS.

## Lot 4 — le plafond, réglable *(clos)*

Livré (`b29fd237`) : 42 posé et appliqué sur az.mpstar.ma (auteur + 41
acceptés, le 43ᵉ refusé). Vu en ligne, téléphone et poste : *Server
Settings › Sharing*, valeur lue, enregistrement envoyé ; la route rend 401
à qui n'administre pas. Session d'administration simulée : `admin@` ne peut
pas créer de compte jetable au rôle maison `admin` (journal).

**Se montre** : dans l'administration de Bulwark, le nombre maximal de
destinataires d'un partage ; 42 posé sur az.mpstar.ma.

1. Lire et poser `x:Sharing` (`maxShares`) au nom du compte qui administre
   (`sysSharingGet`, `sysSharingUpdate`, rôle maison `admin`).
2. Mesurer qu'il s'applique sans rechargement ; sinon, l'action qui
   l'applique. *Mesuré : il faut `ReloadSettings` (journal).*

## Lot 5 — le terme d'une cohorte *(clos)*

Livré (`d0385aee`, `b5985feb`, `73609e21`, `ff227363`), migration 0070
passée. Archive refusée à l'écriture par le serveur (tests) ; « Clore » se
confirme ; lecture seule posée dans Stalwart au prochain geste de l'auteur
(mesuré ; résidu : un ajout au dossier reste possible, journal). Vu en
ligne, téléphone et poste : Reprendre depuis l'archive, vers une activité
vivante, formulaire prérempli, la copie part avec ses pièces.

**Se montre** : une cohorte passée sa fin reste dans *Mes cohortes*,
grisée, en lecture ; ses élèves lisent encore ses publications.

1. Passée sa fin, la cohorte est **définitivement** en lecture seule :
   plus de publication, de modification, de correction des membres,
   auteur compris ; pas d'avis. Dans Stalwart, chaque destinataire de ses
   dossiers passe en lecture, titulaire compris (plan § 3 ter).
2. Rien ne la rouvre : la correction d'une cohorte passée sa fin se refuse
   (serveur et modale) ; « Clore », geste sans retour, se confirme.
3. **Reprendre** une publication d'une cohorte archivée : son créateur en
   pose une copie, qu'il modifie, dans une cohorte ou un cours vivants (la
   « réutilisation » de Classroom) ; les pièces se recopient.
4. Les membres ne se retirent pas au changement de classe ; le départ du
   centre les éjecte, par sa propre procédure.
