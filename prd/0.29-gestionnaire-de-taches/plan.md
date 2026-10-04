# 0.29 — La liste des tâches

Sadik, 4 oct. 2026 : un gestionnaire de tâches dans la plateforme. Chacun y
pose ses tâches à lui ; les professeurs et les colleurs y trouvent en plus
ce que le centre attend d'eux. Chaque entrée de ce genre est un lien vers la
fenêtre ou l'écran qui la traite, et c'est là qu'elle se fait.

## 1. Tranché (Sadik, 4 oct.)

1. **Au LMS**, pas au SIS : une section à elle dans la barre, titrée
   **Mes tâches**, avec une seule entrée, **Liste** (`/lms/taches`). Le
   draft la plaçait au SIS, dans *Le temps*, après *Ma semaine*. La raison
   du changement : quatre tâches dues sur cinq se font au LMS.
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
- **Les liens profonds** : seul le cahier en a un (`?vue=cahier` sur la page
  du cours). L'appel s'ouvre en fenêtre depuis *Absences* au SIS. La
  planche et l'évaluation s'ouvrent en fenêtre depuis *Mes colles* au LMS.
  Le programme a son écran (`/lms/colles/programme`).
- **La barre du LMS** (`lms-app.tsx`) monte ses sections à partir des
  données de l'acteur (`/api/lms/cours`). L'entrée *Liste* s'y ajoute
  comme *Colles* et *Activités*.

## 3. Le modèle

### 3.1 Les tâches dues : calculées, jamais copiées

**Aucune table.** La liste des tâches dues se calcule à chaque lecture, à
partir des mêmes fonctions pures que les rappels. Une copie en base
vieillirait sans bruit : un appel fait au SIS laisserait une tâche ouverte
au LMS. C'est ce que demande le draft : *« un soin particulier devra être
porté envers la bascule SIS ↔ LMS »*. La base est une seule, le calcul
aussi ; seul l'écran change de module.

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

## 4. L'écran

- **Liste** (`/lms/taches`), avec son titre au bureau.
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

- **La liste** s'ouvre à qui a le LMS (`lms` › `consulter`). Chacun n'y
  voit que ses propres tâches personnelles.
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
2. **Les planches et le programme.** On écrit le calcul des planches, puis
   on borne le programme à la fin de semaine (§ 7, point 1).
3. **La route** `GET /api/lms/taches?vue=jour|semaine&du=<jour>` : les
   tâches dues et les personnelles, au jour du centre.
4. **Les tâches personnelles** : la migration 0106, passée **avant** la
   bascule qui l'emploie, puis les routes `POST`, `PATCH` et `DELETE`.
5. **Les liens profonds** de § 3.3, un écran à la fois.
6. **L'écran** *Liste* et son entrée dans la barre du LMS.
7. **Recette** sur poste et sur téléphone : un professeur, un colleur
   extérieur, un élève, sur les comptes de démonstration.

## 7. À trancher

Pour chaque point, je propose une réponse par défaut. Sans avis contraire,
c'est elle qui sera appliquée.

1. **La fin de semaine du programme.** Le rappel part le vendredi à
   19 h et le samedi. Je propose que la tâche paraisse dans la liste du
   vendredi 19 h au dimanche soir, et qu'elle s'efface d'elle-même au
   lundi.
2. **Quand une planche est due.** Je propose : à partir du début de la
   séance de colle, pour chaque élève sans planche, jusqu'à ce que la
   semaine soit complétée. Ou bien faut-il la poser avant la colle ?
3. **Le retard.** Je propose : une tâche due non faite reste dans la liste,
   marquée en retard, sept jours. Au-delà, elle relève des relevés de la
   direction, pas de la liste du professeur. Pour l'appel, cela va
   au-delà de la fenêtre de 6 h du rappel : le rappel s'arrête, la liste
   continue.
4. **Les tâches personnelles.** Je propose une première version sans
   répétition ni priorité : titre, note, jour, heure. On les ajoute si
   l'usage les demande.
