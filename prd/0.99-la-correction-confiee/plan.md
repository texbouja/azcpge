# 0.99 — La correction confiée

Sadik, 22 déc. 2026, une fonction **expérimentale** : confier à Claude la
correction des copies du DS de maths de la semaine (21 déc., MP et MPSI).

> Les profs correcteurs récupèrent comme d'habitude leurs paquets de copies
> mais cette fois ils se contenteront de les scanner. […] Après traitement,
> chaque prof devrait vérifier les copies de son paquet et le moment venu
> les livrer en son nom aux élèves.

## 1. Arbitré (22 déc.)

1. **Le traitement se fait sur le VPS**, par Claude Code sans interface
   (`claude -p`), une instance par copie, lancée en tmux. L'extension Chrome
   est écartée pour cet essai.
2. **L'élève se reconnaît à son nom** : il figure sur la copie, et le scan
   porte le nom de l'élève (`NOM Prénom.pdf`). Les deux se recoupent ; un
   désaccord arrête la copie.
3. **La forme de l'annotation** suit l'exemple que Sadik a fait traiter par
   Claude sur sa machine (à fournir) : Typst, un PDF corrigé par scan, le
   texte en **Fontin**, les formules en **Euler Math**.
4. ~~**Copie et note partent par le DS**~~ — remplacé le 23 déc., voir 5.
5. **Le correcteur garde la main de bout en bout** (Sadik, 23 déc. :
   l'écran du SIS « n'arrange pas les profs ») : Claude propose ; le relevé
   se tient **dans la publication du devoir**, en Espaces communs, où
   chaque professeur voit les copies de son paquet et y reporte ses
   rectifications ; il exporte son relevé (xlsx, sans le détail de la
   correction) et le livre à l'administration, avec les copies où il a
   reporté les notes à la main. La plateforme n'écrit aucune note, et ne
   montre aucune copie à l'élève.
6. **Toute la gestion dans Espaces communs** (Sadik, 23 déc.) : les
   correcteurs importent leurs scans depuis la publication du devoir
   (*Importer des copies*) ; ils se rangent dans un espace propre au
   devoir, commun à tous les correcteurs, **allégés** avant d'être gardés
   (les scans pesaient trois fois la copie corrigée). Ne montrer à chacun
   que son paquet est une commodité, non une garde : un professeur de
   l'espace peut ouvrir tout le dossier dans Files. La copie corrigée se
   lit dans la liseuse PDF de la plateforme, et se télécharge à part.

## 2. Le parcours

1. **Déposer.** Le correcteur scanne son paquet (le *Scanner* de 0.27, ou
   son propre scanner) et l'importe depuis la publication du devoir, un
   PDF par copie (lot 6). Chaque scan est allégé (Ghostscript, 150 ppi) et
   rangé dans le dossier `Copies` de la publication ; la copie corrigée y
   vient à côté, `<scan>_corrige.pdf`. **Les copies sont brassées** entre
   les classes du devoir (Sadik, 22 déc.) : un paquet porte des élèves de
   MP\*, MP1 et MP2. Le correcteur d'une copie est celui qui l'a déposée ;
   l'élève se lit sur la copie et se cherche dans toutes les classes du
   devoir. (Jusqu'au lot 5 : `Corrections/<devoir>/` dans les Files de
   chaque correcteur.)
2. **Corriger.** Une tâche reprend les scans déposés : pour chaque copie,
   une instance de Claude lit les pages, l'énoncé, le corrigé et le barème,
   et écrit une source Typst ; la source se compile en PDF corrigé, et une
   note proposée (points par question, total) l'accompagne. Une copie qui
   ne compile pas, ou dont le nom ne se recoupe pas, reste à reprendre.
3. **Vérifier.** Dans la publication du devoir, le correcteur lit chaque
   copie corrigée de son paquet et reporte ses rectifications, question par
   question.
4. **Livrer.** Il exporte son relevé (nom, classe, note) et le remet à
   l'administration, avec les copies ; ses rectifications passent aussi, de
   sa main, sur la fiche de l'élève.

## 3. La forme : l'exemple de Sadik (22 déc.)

Une copie de MP du DS6, corrigée par Claude sur la machine de Sadik. Le PDF
corrigé reprend le scan entier, précédé d'une fiche :

- **La fiche de correction** (page 1) : le titre (« DS6 — Fiche de
  correction »), l'élève, la classe et la date ; puis une section par partie
  du sujet (« Exercice (isotopie) », « Problème (CCMP 2014 MP1) ») avec son
  total à droite ; dans chaque section, **une ligne par question** : son
  numéro, les points obtenus sur le barème (en couleur : vert plein, orange
  partiel, rouge nul), et une phrase qui dit ce qui manque ou ce qui est
  faux. Puis la **note globale** en grand, et une **appréciation** d'un
  paragraphe.
- **Les pages du scan**, une par page, l'image à gauche, et à droite une
  **marge de correction** teintée, séparée par un filet. Dans la marge, à la
  hauteur de la réponse : une étiquette « Q7 1/3 » reliée à la copie par un
  trait pointillé, puis les remarques (ce qui est juste, ce qui manque, la
  correction attendue, formules comprises). Sur la copie elle-même, des
  **✓** verts et des **✗** rouges posés à l'endroit de la ligne visée.

Les points de la fiche et ceux de la marge sont les mêmes ; la note
globale est leur somme.

## 4. Ce qu'il faut à la correction

- **L'énoncé, le corrigé et le barème** du DS, de la main des professeurs :
  Claude corrige contre eux, et ne les invente pas. **Ils se lisent sur la
  plateforme** (Sadik, 22 déc.) : la publication du DS dans l'espace commun
  des professeurs de la matière. `scripts/az/correction/sujet.ts` la recopie
  au nom de son auteur — son document lié, les fichiers qu'il appelle, ses
  pièces — et tire le barème du titre de chaque solution
  (`P2 **(3 pts : limites 1 + existence 2)**`), total vérifié. DS 6 :
  26 questions, 80 points.
- **La source Typst de l'exemple**, si Sadik l'a gardée : elle fixe la
  mise en page plus sûrement que le PDF.
- **Les polices** (reçues le 22 déc.) : Fontin (Book, BookIt, Bold) et
  Euler Math, dans `scripts/az/correction/polices/`. Fontin est arrivée sans
  texte de licence : elle reste hors du dépôt public. Euler Math est sous
  OFL ; elle n'entrera dans `typst/polices` que si la plateforme compose un
  jour ces copies elle-même.

### Les outils (22 déc.)

Le guide de Sadik (`GUIDE_CORRECTION.md`), son gabarit (`correction.typ`)
et son script (`corriger.sh`), écrits par Claude sur sa machine, sont dans
`scripts/az/correction/` — propres à az, hors de GitHub, avec les polices.
Le guide est repris tel quel, sauf ce qui tient à la machine (§ 5 du guide) :
**Typst 0.15.1 est sur l'hôte**, la même version que chez Sadik, et le
script compile sans Docker. Il refuse tout avertissement de Typst (une
police introuvable n'arrête pas la compilation), vérifie les polices
incorporées, et garde la copie d'avant quand il refuse.

## 5. Lots

| lot | |
| --- | --- |
| 1 | l'espace de dépôt : un dossier par devoir chez chaque correcteur — **fait le 22 déc.** |
| 2 | les polices et le gabarit Typst, d'après l'exemple de Sadik — **fait le 22 déc.** |
| 3 | le guide de correction et la tâche : un scan → un PDF corrigé et une note proposée, en tmux, reprise sûre — **fait le 22 déc.** |
| 4 | vérifier et livrer : l'écran du correcteur, la note validée, la copie attachée au rendu — **en ligne le 22 déc.** (migration 0214), **remplacé par le lot 5** |
| 5 | le relevé dans la publication : le paquet du correcteur, ses rectifications par question, l'export xlsx ; l'écran du SIS et la livraison retirés (migrations 0215, 0216) — **en ligne le 23 déc.** |
| 6 | le dépôt dans la publication : *Importer des copies*, le dossier `Copies` commun, l'allègement des scans, la liseuse ; la tâche lit les dépôts (migration 0217) — **en ligne le 23 déc.** |
| 7 | le budget des copies : hors des quotas personnels, un budget du centre ; un fichier par copie ; la suppression par sisadmin@ depuis la console, les liens qui se disent morts (migration 0218) — **en ligne le 23 déc.** |
| 8 | le DS ajouté : son dossier `Copies` à sa création, un avis au centre ; la correction lancée sur demande, sans rien poser à la main — **en ligne le 23 déc.** |
| 9 | les originaux gardés : le scan d'une copie acceptée rangé hors de vue, supprimé par intention depuis la console ; une copie se refait sur lui — **en ligne le 24 déc.** |
| 10 | le scan remplacé, la copie retirée, les pages dans l'ordre du livret (migration 0219) — **en ligne le 26 déc.** |
| 11 | le moteur dans le socle : guide, gabarit, contrôles, tâche et lanceur sous `scripts/correction/`, configurables par centre ; les reprises d'az restent à az — **fait le 26 déc.** |
| 12 | deux livrets dans un scan : le dépôt des copies reçoit jusqu'à 150 Mo, sur sa seule route — **en ligne le 26 déc.** |
| 13 | le relevé commun : toutes les copies du devoir, en tableau trié et filtré, l'harmonisation et sa fourchette enregistrée (migration 0220) ; la carte d'une copie garde ses questions — **en ligne le 27 déc.** |
| 14 | le barème du devoir, réglable (migration 0221) ; le relevé exporté : les copies montrées, leur correcteur et leur note sur 20, la matière en titre — **en ligne le 27 déc.** |
| 15 | les notes saisies : *Ajouter des notes*, avec ou sans la copie corrigée ; toute note se change par tout professeur du devoir, à l'enregistrement, et s'inscrit au journal ; le relevé porte la note brute et la formule de la note sur 20 (migration 0222) |
| 16 | le scan en double : la tâche le corrige, reconnaît l'élève déjà au relevé et le note sur le dépôt ; son correcteur remplace la copie, sans recorrection, ou retire le scan (migration 0223) |

Les lots 1 à 3 tiennent l'essai de cette semaine ; le lot 4 touche la base
(la copie attachée à la note) : sa migration passe seule, avant le
déploiement qui s'en sert.

### Le lot 4, tel que posé (22 déc.) — remplacé par le lot 5

- **La table `copies_corrigees`** (migration 0214) : une ligne par copie
  et par élève — le PDF corrigé dans les Files du correcteur, les points
  proposés question par question, la note validée, l'instant de la
  livraison. `tache.ts --epreuve=<devoir>` l'écrit.
- **L'écran *Corrections*** (Scolarité) : l'enseignant y voit son paquet —
  l'élève et sa classe, ce qui est à vérifier, le PDF, la note proposée ;
  il valide la proposée ou en saisit une autre (au quart de point, dans le
  barème), puis **Livrer** (confirmé). La direction et l'administration y
  voient tous les paquets, sans plume.
- **Livrer** écrit dans `notes`, au nom du correcteur (`correcteurId` et
  `saisiePar`) : jamais par-dessus une note déjà posée, jamais après le
  rendu. Le barème et la fourchette du DS restent à la scolarité.
- **L'élève** ouvre sa copie depuis la puce de sa note, une fois la copie
  livrée **et** le DS rendu ; le PDF se lit dans les Files du correcteur, à
  son nom. Personne d'autre que l'élève, son correcteur et la direction ne
  l'ouvre.

### Le lot 5, tel que posé (23 déc.)

- **La copie se rattache à la publication** qui porte le sujet et le
  barème (`publication_id`, migration 0215), et non plus à un devoir du
  SIS. `rectifications` tient ce que le correcteur a reporté, question par
  question ; la note retenue en est la somme, la proposition reste ce
  qu'elle est. Une proposition refaite (scan redéposé) efface les
  rectifications.
- **Le relevé** vient dans la page de la publication, sous ses pièces :
  le correcteur y voit ses copies, et elles seules — l'élève, sa classe, ce
  qui est à vérifier, le PDF, la note retenue ; une ligne s'ouvre sur ses
  questions, où il saisit ses points (au quart de point, dans le barème de
  la question ; vide, la proposition revient). Espaces communs ne se lit
  qu'entre professeurs du niveau : la règle de lecture du LMS suffit.
- **Relevé** exporte un xlsx : `ID` (code d'inscription), `NOM`,
  `PRÉNOM` — les en-têtes des autres relevés du centre —, classe, devoir,
  note, barème ; rangé par classe puis par nom, `ds-6_<correcteur>.xlsx`
  (Sadik, 23 déc. : l'ID des élèves et la référence au devoir).
- **Retirés** : l'écran *Corrections* du SIS, la livraison dans `notes`, le
  lien de la copie sur la fiche de l'élève ; leurs colonnes et leurs droits
  tombent avec 0216, après la bascule.

### Le lot 6, tel que posé (23 déc.)

- **Importer des copies**, dans la publication d'un DS d'espace commun
  (catégorie `ds`), ouvre une modale à la manière de l'envoi de Files
  (Sadik, 23 déc.) : des PDF s'y ajoutent en plusieurs fois, choisis ou
  glissés ; chacun garde son nom d'origine, modifiable. Rien ne part avant
  **Importer** ; chaque fichier montre alors son envoi (en %), puis son
  allègement ; un refus reste dans la liste et se renvoie. Un fichier par
  requête (50 Mo au plus), l'un après l'autre. Le serveur l'allège par Ghostscript — images à 150 ppi, la
  résolution où la correction lit les pages —, refuse un PDF que
  Ghostscript ne lit pas entier (tronqué : il écrit `**** Error`), et garde
  l'original si l'allègement n'allège pas. Un nom déjà pris reçoit un
  numéro : rien ne s'écrase.
- **Le dossier `Copies`** vit dans le dossier de la publication (compte
  `lms`) et hérite de son partage : le groupe de l'espace, tous droits.
  Le compte des tâches y écrit ; les professeurs y lisent avec leur
  session. Supprimer la publication supprime le dossier.
- **`copies_deposees`** (0217) : une ligne par scan — qui l'a déposé, où
  il vit, son poids reçu et rangé. Un scan pas encore corrigé se retire
  (confirmé) ; corrigé, il reste.
- **La liste** montre, sous les copies corrigées, les scans qui attendent
  (horloge, poids rangé ; le poids reçu au survol). L'œil ouvre la copie
  corrigée dans la liseuse ; le téléchargement est à côté.
- **La tâche** lit les dépôts au lieu des dossiers des correcteurs. Les
  deux copies du DS 6 d'avant y ont été rangées
  (`vers-la-publication.ts`) : 17,3 → 5,6 Mo et 16,0 → 4,9 Mo ; leurs
  originaux restent dans `Corrections/DS 6/` chez Sadik.

### Le lot 7, tel que posé (23 déc.)

- **Les copies ne pèsent sur personne** : le quota d'un professeur ne les
  a jamais comptées (le dossier `Copies` vit dans `lms`, hors des pièces
  mesurées). Elles ont leur propre **budget, celui du centre** —
  `quota_copies_octets`, 20 Go à la pose (0218) — que vérifie chaque
  dépôt : un scan qui le dépasserait est refusé (409).
- **Un fichier par copie** : la copie corrigée acceptée, la tâche supprime
  le scan et marque le dépôt. L'original d'un scan, lui, ne survit pas à
  l'allègement (rien ne le range). Les deux copies d'avant y ont été
  ramenées (`un-fichier-par-copie.ts`).
- **La suppression se fait par intention, et par sisadmin@** (Sadik,
  23 déc.) : console *Limits › Marked scripts*, un devoir par ligne, son
  poids, sa corbeille confirmée. Le dossier `Copies` part ; les lignes
  restent, marquées `supprime_le` — le relevé garde ses notes. La console
  n'ouvre pas Espaces communs : elle écrit par le compte des tâches.
- **Un lien mort se dit** : une copie supprimée, ou dont le fichier a
  disparu, montre « Le fichier n'est plus disponible » au lieu de l'œil
  et du téléchargement.
- **Le PDF corrigé ne s'allège pas** : Ghostscript n'en tire rien (voir
  le journal) ; il reste tel que `corriger.sh` le rend.

### Le lot 8, tel que posé (23 déc.)

- **Tout s'active par la catégorie** (Sadik, 23 déc.) : une publication
  d'espace commun créée en *DS*, ou qui le devient, reçoit son dossier
  `Copies` (`preparerLesCopies`). Le bouton *Importer des copies* y était
  déjà lié.
- **Un avis part du centre** (Sadik, 23 déc.) : le compte des tâches écrit
  aux adresses du paramètre `avis_des_devoirs` (console *Limits › Marked
  scripts*, *New test notice*) — le titre, l'espace, l'auteur, l'identifiant
  et le lien. Un seul par publication (trace `devoir_avis`).
- **La correction se lance sur demande** : Sadik, prévenu, la demande ;
  elle part de `lancer.sh --publication=<id>`, en tmux. Ce qui se posait à
  la main se déduit : les élèves, des classes de l'espace (sa matière à
  son niveau) ; le dossier de travail, `~/corrections/<espace>/<titre>/` ;
  `devoir.json`, du barème.
- **Sans barème dans les solutions, rien ne se corrige** : les scans
  attendent que les solutions le portent.
- La correction reste à la machine (`scripts/az/`) : elle emploie Claude
  Code, propre à ce centre. Le socle n'en porte que le dossier.

### Le lot 9, tel que posé (24 déc.)

- **Le scan d'une copie acceptée se garde** (Sadik, 24 déc.) : une
  correction peut avoir à se refaire — la règle du retiré, posée après
  coup, l'a montré. Le scan, allégé au dépôt, quitte `Copies` pour
  `Originaux/<devoir>`, à la racine de `lms`, au lieu d'être supprimé.
  Ce que le lot 7 posait (« un fichier par copie ») vaut pour `Copies`.
- **Hors de vue** : `Originaux` n'est partagé qu'avec le compte des
  tâches, comme la racine du Mur. Le scan rangé reçoit le partage de son
  nouveau dossier — Stalwart ne le lui donne pas (journal).
- **Il pèse sur le budget** : sa ligne de dépôt reste sans marque tant
  qu'il est là ; la tâche et le relevé le reconnaissent à sa copie
  corrigée (`copies_corrigees.scan`). Aucune migration.
- **Il se supprime par intention, une fois la correction close** : la
  console *Limits › Marked scripts* porte, par devoir, le nombre
  d'originaux et leur corbeille confirmée (*Delete originals*) ; supprimer
  les copies d'un devoir emporte aussi ses originaux. Ou, ici, à la
  demande de Sadik.
- **Une copie se refait sur son original** (`scripts/az/correction/refaire.ts`) ;
  pour une copie acceptée avant ce lot, sur le scan rebâti des pages de
  la copie corrigée. Une copie déjà rectifiée ne se refait pas.

### Le lot 10, tel que posé (25 déc.)

- **Une copie corrigée reçoit un nouveau scan** (Sadik, 25 déc. : un
  livret complété de deux pages oubliées) : dans le relevé, la copie
  dépliée porte *Remplacer le scan* ; le dépôt garde la copie qu'il
  remplace (`copies_deposees.remplace`, migration 0219, additive). Une
  horloge le dit sur la ligne tant que le nouveau scan attend, et un
  second remplacement se refuse jusque-là.
- **La tâche le recorrige à sa place**, pour le même élève seulement : la
  copie corrigée est réécrite dans son nœud, sa ligne du relevé reprend la
  nouvelle proposition — les rectifications s'y perdent, la confirmation
  le dit avant —, l'ancien original s'en va et son dépôt est marqué.
- **Une copie corrigée se retire** (*Retirer la copie*, confirmé) : son
  PDF, son original, un scan qui l'attendait, sa ligne du relevé. Son
  dépôt reste, marqué, hors du budget. Un scan en attente se retirait
  déjà (lot 6).
- **L'ordre des pages est celui du livret** (Sadik, 25 déc.) : les
  numéros imprimés au bas des pages, jamais les questions. Un second
  livret suit le premier, ses numéros reprennent à 2 ou 3. L'instance
  remet le scan en ordre avant toute lecture (`ordonner.sh`, toutes les
  pages, chacune une fois) ; un numéro qui saute est une page absente du
  scan, signalée. L'original rangé est le scan remis en ordre.

### Le lot 11, tel que posé (26 déc.)

- **Le moteur devient applicatif** (Sadik, 26 déc. : un autre centre le
  déploie) : `GUIDE_CORRECTION.md`, `consigne.md`, `correction.typ`,
  `corriger.sh`, `copie.sh`, `ordonner.sh`, `sujet.ts`, `tache.ts`,
  `refaire.ts` et `lancer.sh` passent de `scripts/az/correction/` à
  `scripts/correction/`, dans le dépôt du socle. Le guide et la consigne y
  perdent ce qui tenait à az (les classes, les dates de décision, les
  chemins), pas une règle.
- **Ce qui distingue un centre passe par l'environnement** :
  `CORRECTION_ENV`, le fichier d'environnement du socle (requis) ;
  `CORRECTION_DOCKER`, la commande docker de qui lance ;
  `CORRECTION_DOSSIER`, où vivent les dossiers de travail
  (`~/corrections` par défaut). À az, `scripts/az/correction/lancer.sh`
  les pose et appelle le lanceur du socle ; ses reprises (`importer.ts`,
  `espace.ts`, `depuis-les-files.ts`, `vers-la-publication.ts`,
  `un-fichier-par-copie.ts`) restent dans `scripts/az`.
- **Euler Math entre dans le dépôt, Fontin non** : sa licence (exljbris)
  permet l'usage gratuit et l'incorporation dans un document, pas la
  redistribution. Chaque installation la pose dans `polices/`
  (`LISEZMOI.md`), que `.gitignore` tient fermé à `Fontin*`.
- **Par passage, dix scans par correcteur** (`--par-correcteur`, Sadik,
  26 déc.), dans l'ordre du dépôt, deux à deux.

### Le lot 12, tel que posé (26 déc.)

- **Un scan de deux livrets dépasse 50 Mo** (HAMANI, DS4 de MPSI) : un
  livret pèse de 12 à 35 Mo tel que reçu, de 2 à 5 Mo une fois allégé.
  La fenêtre d'import le refusait avant tout envoi.
- **Le dépôt reçoit jusqu'à 150 Mo** : la fenêtre, la route et le proxy
  du socle (`proxyClientMaxBodySize`, qui garde en mémoire toute
  requête) ; nginx l'ouvre sur la seule route des copies, le reste du
  site garde 50 Mo. Stalwart ne reçoit que le PDF allégé : sa borne ne
  bouge pas.

### Le lot 13, tel que posé (27 déc.)

- **Chaque correcteur voit toutes les copies du devoir** (Sadik, 27 déc.),
  avec la colonne *Correcteur* : la publication vit en Espaces communs,
  que seuls les professeurs du niveau lisent. Le PDF d'une copie s'ouvre
  à tous ; **la rectifier, remplacer son scan ou la retirer reste à son
  correcteur**. Les scans en attente restent ceux de qui les a déposés.
- **Le tableau prend la forme de la saisie des notes du SIS** : tri par
  élève ou par note, *Tri par classe*, filtres *Correcteur* et *Classe*,
  la recherche par nom, tout dans l'adresse. Une ligne s'ouvre sur la
  carte de la copie, ses questions une à une : la carte reste, c'est là
  que le correcteur rectifie.
- **L'harmonisation, comme à la saisie des notes** : la fourchette sur 20
  (note minimale, note maximale) et le résumé en tête ; la note
  harmonisée a sa colonne, calculée par la règle commune
  (`notesSur20`) sur toutes les copies du devoir. Sans fourchette entière,
  la note est ramenée au barème.
- **La fourchette s'enregistre, une par devoir, commune à tous** (Sadik,
  27 déc.) : table `fourchettes_des_copies` (migration 0220, additive,
  avant la bascule). Tout professeur qui écrit la publication la règle.
- **L'export xlsx ne change pas** dans ce lot : il garde le paquet du
  correcteur. Il se reprendra ensuite (lot 14).

### Le lot 14, tel que posé (27 déc.)

- **Un champ *Barème* dans l'harmonisation** (Sadik, 27 déc.) : vide, il
  montre le total des points du document du devoir, qui tient ; écrit, il
  le remplace. Il ne sert que sans fourchette entière : avec la note
  minimale et la note maximale, l'harmonisation l'ignore. Il s'enregistre
  avec la fourchette, commun au devoir (colonne `bareme`, migration 0221,
  additive, avant la bascule).
- **Le relevé exporté** (Sadik, 27 déc.) : la matière en titre, puis
  `CODE INSCRIPTION | NOM | PRENOM | Classe | DEVOIR | CORRECTEUR | NOTE`,
  la note harmonisée sur 20 — **jamais la note brute**. Il ne porte que les
  copies que l'écran montre (ses filtres), rangées par nom d'élève ; la
  note se calcule sur toutes les copies du devoir, comme à l'écran, par
  la même fonction (`notesDuDevoir`). Le fichier porte le nom du devoir.

### Le lot 15, tel que posé (27 déc.)

- **Des professeurs corrigent à la main**, ou par leurs propres moyens
  (Sadik, 27 déc.) : *Ajouter des notes*, à côté d'*Importer des
  copies*, ouvre une fenêtre d'une ligne par élève — son nom trouvé en le
  tapant, parmi les élèves des classes du devoir qui n'ont pas encore de
  copie ; sa note globale, **brute, sur le barème du devoir**, comme les
  autres ; `+` pour une ligne de plus. Le scan de la copie corrigée vient
  s'il veut : allégé, rangé dans `Copies`, sans aucune lecture.
- **Une telle copie n'a pas de détail** : sa note globale se change dans
  sa carte. Une copie corrigée par question garde ses points, éditables,
  et son total calculé. Une note saisie n'a ni scan d'origine ni
  remplacement ; elle se retire comme une autre. En base : `scan` et
  `noeud` deviennent facultatifs, `note_saisie` porte la note (migration
  0222, additive, avant la bascule).
- **Tout professeur qui écrit la publication change toute note** (Sadik,
  27 déc. : les copies se rendent dans chaque classe, et une réclamation
  se règle là) — ce qui revient sur le choix du lot 13. Remplacer le scan
  et retirer la copie restent à son correcteur. Un changement attend
  *Enregistrer* ; quitter une carte qui en porte se confirme.
- **Le journal des modifications** (`modifications_des_copies`) : une
  note saisie, une note changée, des points changés — avant, après, qui,
  quand. Le serveur seul le tient ; sans clé étrangère, il survit à la
  copie retirée.
- **Le relevé porte la note brute** (Sadik, 27 déc. : l'administration le
  vérifie contre les copies), et la colonne `NOTE` **la formule** de la
  note sur 20, selon la règle de l'écran : `ROUND(brute × 20 / barème ; 2)`,
  ou l'harmonisation affine, de l'étendue brute vers la fourchette. Ses
  paramètres sont en tête, chacun dans sa cellule, sous la colonne de la
  note brute, et l'étendue y est **celle du devoir entier** : un relevé
  filtré sur un correcteur ou une classe garde les notes de l'écran. Sans
  règle (ni barème ni fourchette, ou toutes les copies à la même note), la
  colonne reste vide.

### Le lot 16, tel que posé (27 déc.)

- **Un scan redéposé par l'import** (HRITINE et Sadik, 27 déc.) : la tâche
  le corrigeait, puis le refusait comme « élève déjà corrigé dans un autre
  scan » ; il restait dans la liste, sans dire pourquoi, et rien ne
  permettait de le prendre. Or le correcteur a souvent une raison : des
  pages manquaient à la première copie.
- **La tâche ne remplace rien d'office** : elle note sur le dépôt la copie
  qu'il double et la note qu'il donnerait (`doublon_de`, `doublon_note`,
  migration 0223, additive), et son état devient `doublon : <copie>`. Le
  dépôt ne se recorrige plus à chaque passage.
- **La ligne du scan le dit** : *Doublon de NOM Prénom*, la note au relevé
  et celle du scan. Le correcteur de la copie — qui a déposé le scan —
  choisit **Remplacer la copie** (le dépôt reçoit `remplace`, comme par
  *Remplacer le scan* ; au passage suivant, la correction déjà faite se
  pose sans être refaite ; des changements à la main sur la copie se
  confirment avant d'être perdus) ou **retirer** le scan.
- Une note saisie (lot 15) se double et se remplace de même : la copie
  corrigée y gagne son détail par question.
- **Les doublons d'avant** se rattrapent d'après leur dossier de travail
  (`scripts/az/correction/doublons-du-lot-16.ts`).

## 6. À savoir

- **Les copies sortent de la machine** : Claude Code envoie les pages à
  Anthropic pour les lire. C'est le choix de Sadik pour cet essai, chaque correction lancée à sa demande (lot 8) ; il est
  dit ici parce que la plateforme n'appelle aucun tiers par ailleurs.
- **Rien ne part à un élève sans le correcteur** : la correction de Claude
  est une proposition ; le relevé et les copies, le professeur les remet
  lui-même.
