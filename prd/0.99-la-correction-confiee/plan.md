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
4. **Copie et note partent par le DS** : Claude propose une note selon le
   barème ; le correcteur la valide ou la change ; la copie corrigée
   s'attache à la note et part à l'élève avec le rendu du DS, au nom du
   correcteur.

## 2. Le parcours

1. **Déposer.** Le correcteur scanne son paquet (le *Scanner* de 0.27, ou
   son propre scanner) et dépose les PDF dans **ses** Files, dossier
   `Corrections/<devoir>/` (DS 6 : posé le 22 déc. chez TAIBI, HRITINE et
   BOUJAIDA, `scripts/az/correction/espace.ts`), un fichier par copie,
   `NOM Prénom.pdf`. La copie corrigée y vient à côté,
   `NOM Prénom_corrige.pdf`. Le dossier est à lui : rien n'est partagé.
   **Les copies sont brassées** entre les classes du devoir (Sadik,
   22 déc.) : un paquet porte des élèves de MP\*, MP1 et MP2. Le correcteur
   d'une copie est celui dont le dossier la porte ; l'élève se cherche dans
   toutes les classes du devoir.
2. **Corriger.** Une tâche reprend les scans déposés : pour chaque copie,
   une instance de Claude lit les pages, l'énoncé, le corrigé et le barème,
   et écrit une source Typst ; la source se compile en PDF corrigé, et une
   note proposée (points par question, total) l'accompagne. Une copie qui
   ne compile pas, ou dont le nom ne se recoupe pas, reste à reprendre.
3. **Vérifier.** Le correcteur lit chaque copie corrigée de son paquet, et
   valide la note proposée ou la change.
4. **Livrer.** Le moment venu, le correcteur livre son paquet : les notes
   s'écrivent comme une saisie à son nom (`correcteurId`), et chaque élève
   trouve sa copie corrigée avec le rendu du DS.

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
| 4 | vérifier et livrer : l'écran du correcteur, la note validée, la copie attachée au rendu — **en ligne le 22 déc.** (migration 0214) ; reste l'essai sur téléphone, sur les premières copies |

Les lots 1 à 3 tiennent l'essai de cette semaine ; le lot 4 touche la base
(la copie attachée à la note) : sa migration passe seule, avant le
déploiement qui s'en sert.

### Le lot 4, tel que posé (22 déc.)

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

## 6. À savoir

- **Les copies sortent de la machine** : Claude Code envoie les pages à
  Anthropic pour les lire. C'est le choix de Sadik pour cet essai ; il est
  dit ici parce que la plateforme n'appelle aucun tiers par ailleurs.
- **Rien ne part à un élève sans le correcteur** : la correction de Claude
  est une proposition, la livraison est un geste du professeur.
