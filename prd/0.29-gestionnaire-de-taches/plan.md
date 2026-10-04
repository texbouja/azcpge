# 0.29 — La liste des tâches

Sadik, 4 oct. 2026 : un gestionnaire de tâches dans la plateforme. Chacun y
pose ses tâches à lui ; les professeurs et les colleurs y trouvent en plus
ce que le centre attend d'eux. Chaque entrée de ce genre est un lien vers la
fenêtre ou l'écran qui la traite, et c'est là qu'elle se fait.

## 1. Tranché (Sadik, 4 oct.)

1. **Au SIS, dans *Le temps*, juste après *Ma semaine*** : l'écran
   **Mes tâches** (`/sis/taches`), comme le draft. Un moment, on l'a logé
   au LMS, parce que quatre tâches dues sur cinq s'y font ; mais l'appel se
   fait au SIS, et la liste est le pendant de *Ma semaine* (journal, 4
   oct.). Une tâche mène donc d'un module à l'autre (§ 3.4).
2. **Cinq tâches dues** :
   - l'appel ;
   - le cahier de textes ;
   - les planches de colle ;
   - les rapports de colle ;
   - le programme de colle de la semaine suivante.
3. **Le programme n'apparaît qu'en fin de semaine.**
4. **Une tête *Jour* | *Semaine*** règle la vue.
5. **Une tâche due ne se coche pas dans la liste** : elle disparaît quand ce
   qu'elle demande est fait, là où ça se fait.
6. **La fin de semaine du programme** : la tâche paraît du vendredi 19 h au
   dimanche soir, et s'efface d'elle-même au lundi.
7. **Les planches sont dues la veille de la colle, à 19 h** : le
   professeur doit imprimer le sujet avant la séance, un rappel au début de
   la colle viendrait trop tard. Une par élève sans planche ; en retard dès
   le début de la séance.
8. **Le retard** : une tâche due non faite reste sept jours, marquée en
   retard. Pour l'appel, la liste va au-delà de la fenêtre de 6 h du
   rappel : le rappel s'arrête, la liste continue. Au-delà de sept jours,
   l'oubli relève des relevés de la direction.
9. **Les tâches personnelles**, en première version : titre, note, jour,
   heure. Ni répétition ni priorité ; elles viendront si l'usage les
   demande.
10. **Qui a l'écran : le professeur et l'élève** (`tutor`, `eleve` ; le
    colleur extérieur est `tutor`). Le staff ne l'a pas. L'élève n'y a
    d'abord que ses tâches personnelles ; viendront, **hors de ce
    chantier**, les devoirs à rendre et le suivi du TIPE. Les genres de
    tâches dues restent donc ouverts : un genre de plus, c'est une fonction
    de plus dans `lib/taches-dues/`, sans toucher à l'écran.

## 2. Ce qui existe (lu le 4 oct.)

- **Quatre rappels du socle** (`lib/taches/`), lancés par la crontab
  (`tache-du-socle.sh`). Chacun sépare déjà le calcul de ce qui est dû,
  **pur** (fuseau et instant en argument), de l'envoi du courrier :

  | tâche | calcul pur | ce qui la ferme |
  | --- | --- | --- |
  | appel | `lib/sis/rappel-appel.ts` (`seancesARappeler`) | l'appel fait de la séance |
  | cahier | `lib/lms/cahier-rappel.ts` (`rappelsDuSoir`) | l'entrée du cahier écrite |
  | programme | `lib/lms/programme-rappel.ts` (`rappelsDuProgramme`) | le programme publié pour la semaine suivante |
  | rapports | `lib/lms/rapports-rappel.ts` (`momentDuRappel`) | les rapports de la semaine rendus complets |

  **Les planches n'ont pas de rappel.** Leur calcul est à écrire, sur le
  même modèle : `collesPlanches` dit par élève si une planche est posée.
  Ce chantier ne crée pas de rappel par courrier pour les planches. Les
  courriers restent ceux de la plateforme ; la liste se contente de
  rappeler, et suit l'état du système.
- **Les liens profonds** : seul le cahier en a un (`?vue=cahier` sur la page
  du cours). L'appel s'ouvre en fenêtre depuis *Absences* au SIS. La
  planche et l'évaluation s'ouvrent en fenêtre depuis *Mes colles* au LMS.
  Le programme a son écran (`/lms/colles/programme`).
- **Les écrans du SIS** sont déclarés dans `nomenclature.tsx` ; le thème
  `temps` porte *Ma semaine*, l'emploi du temps, l'Agenda du centre et le
  Colloscope. Leurs droits se posent dans `rbac_ecrans` par migration
  (modèle : 0058, *Ma semaine*).
- **Passer d'un module à l'autre** se fait déjà par un lien du site : le
  rail (`navigation-rail.tsx`) mène au SIS et au LMS par des `Link`, en
  navigation côté client, sans recharger la page. Le socle, la session et
  le rail restent en place ; seul le module se remonte et relit ses
  données.

## 3. Le modèle

### 3.1 Les tâches dues : calculées, jamais copiées

**Aucune table.** La liste des tâches dues se calcule à chaque lecture, à
partir des mêmes fonctions pures que les rappels. Une copie en base
vieillirait sans bruit : un appel fait au SIS laisserait une tâche ouverte
au SIS, ou un cahier écrit au LMS sa tâche dans le SIS. C'est le premier
sens de la phrase du draft : *« un soin particulier devra être porté envers
la bascule SIS ↔ LMS »*. La base est une seule, le calcul aussi.

Chaque rappel garde son courrier ; ce qu'on factorise, c'est la lecture des
lignes en base, qui passe de `lib/taches/rappel-*.ts` à
`lib/taches-dues/`, une fonction par genre. Le rappel l'appelle, la route de
la liste aussi. **Le rappel et la liste ne peuvent pas se contredire**, et
c'est la règle à tenir lot après lot.

Une tâche due rendue à l'écran :

| champ | |
| --- | --- |
| `genre` | `appel`, `cahier`, `planches`, `rapports`, `programme` |
| `jour`, `heure` | heure murale du centre, pas un instant (AGENTS.md, *Heures*) |
| `objet` | ce que l'écran affiche : classe, matière, séance |
| `lien` | le chemin du site qui ouvre la fenêtre ou l'écran (§ 3.3) |
| `enRetard` | l'échéance est passée |

### 3.2 Les tâches personnelles : une table

`taches_personnelles` (migration 0106, additive) :

| colonne | |
| --- | --- |
| `id`, `personne_id` | à qui ; on ne lit que les siennes |
| `titre` | tel qu'écrit, 200 signes |
| `note` | facultative, telle qu'écrite |
| `jour` | `date`, facultatif : le jour où elle tombe |
| `heure` | `time`, facultatif ; heure murale |
| `faite_le` | instant, nul tant qu'elle est ouverte |
| `cree_le`, `modifie_le` | instants |

Le contenu stocké est celui de l'auteur, et rien d'autre (AGENTS.md,
*Données et présentation*).

### 3.3 Les liens

| genre | lien | à poser |
| --- | --- | --- |
| appel | `/sis/absences?seance=<id>` | *Absences* ouvre la fenêtre d'appel de la séance |
| cahier | `/lms/cours/<classe>/<matière>?vue=cahier&seance=<id>` | existe ; `seance` place sur la bonne entrée |
| planches | `/lms/colles?du=<lundi>&creneau=<id>&fenetre=planche` | *Mes colles* ouvre la fenêtre de la planche |
| rapports | `/lms/colles?du=<lundi>` | *Mes colles*, sur la semaine à compléter |
| programme | `/lms/colles/programme?classe=<id>&matiere=<id>&semaine=<lundi>` | l'écran se place sur ce cours |

Un lien vers un objet hors de portée ouvre l'écran sans la fenêtre : la
garde de la route reste seule juge.

### 3.4 Aller et revenir entre le SIS et le LMS

C'est le second sens de la phrase du draft. **Le passage lui-même ne pose
pas de problème** : c'est le geste du rail, une navigation côté client dans
le même socle. Trois choses demandent pourtant du soin :

1. **Ouvrir la fenêtre, pas seulement l'écran.** Sans le lien profond de
   § 3.3, la tâche mène à *Mes colles* et le professeur cherche la colle.
   C'est le gros du travail, écran par écran (lot 5).
2. **Revenir.** Le lien porte `retour=/sis/taches` ; quand la fenêtre ouverte
   par lui se ferme (faite ou abandonnée), le module revient à la liste.
   Le retour du navigateur fait la même chose. On ne revient pas d'un écran
   ouvert sans fenêtre (le programme) : le rail suffit.
3. **Une liste juste au retour.** La liste se relit à chaque montage : la
   tâche faite n'y est plus. Rien n'est gardé côté navigateur.

La barre du module d'arrivée éclaire son écran comme d'habitude ; le rail
éclaire le module.
## 4. L'écran

- **Mes tâches** (`/sis/taches`), avec son titre au bureau.
- En tête : *Jour* | *Semaine*, les flèches pour changer de jour ou de
  semaine, et *Ajouter*.
- **Les tâches dues** viennent d'abord, groupées par genre. Les tâches en
  retard sont marquées comme telles. Toucher une tâche ouvre son lien.
- **Les tâches personnelles** suivent : une case à cocher, le titre, et
  l'heure si elle est posée. Toucher le titre ouvre la fenêtre d'édition
  (titre, note, jour, heure, *Supprimer*). Une tâche sans jour se montre
  dans toutes les vues, jusqu'à ce qu'elle soit cochée.
- **Faites** : un bouton bascule montre les tâches cochées, que la vue
  courante cache.
- Aucune phrase d'explication à l'écran (AGENTS.md). Vérifié sur un
  téléphone avant d'être dit livré.

## 5. Les droits

- **L'écran** `taches` s'ouvre par `rbac_ecrans` (migration 0106) :
  `consulter` et `ecrire` pour `tutor` et `eleve` (§ 1, point 10). Chacun
  n'y voit et n'y écrit que ses propres tâches personnelles.
- **Les tâches dues** s'affichent pour qui elles visent : le professeur du
  cours pour l'appel, le cahier et le programme ; le colleur du créneau pour
  les planches et les rapports. C'est la même règle que les rappels. Les
  comptes de démonstration voient les leurs, dans la démonstration, et
  n'envoient toujours aucun rappel.
- Une session d'assistance lit et n'écrit rien (0.16, § 5.3).

## 6. Les lots

1. **Les tâches dues, en commun avec les rappels.** On sort la lecture des
   quatre rappels vers `lib/taches-dues/`, sans changer ce qu'ils envoient.
   Leurs essais existants doivent passer tels quels.
2. **Les planches et le programme.** On écrit le calcul des planches (la
   veille à 19 h), puis on borne le programme à la fin de semaine (§ 1,
   points 6 et 7).
3. **La route** `GET /api/sis/taches?vue=jour|semaine&du=<jour>` : les
   tâches dues et les personnelles, au jour du centre.
4. **Les tâches personnelles** : la migration 0106 (les droits et la
   table, ensemble), passée **avant** la bascule qui l'emploie, puis les
   routes `POST`, `PATCH` et `DELETE`.
5. **Les liens profonds et le retour** (§ 3.3, § 3.4), un écran à la fois.
6. **L'écran** *Mes tâches* et sa place dans *Le temps*.
7. **Recette** sur poste et sur téléphone : un professeur, un colleur
   extérieur, un élève, sur les comptes de démonstration.

## 7. À trancher

Rien (§ 1, point 10, le 4 oct.).
