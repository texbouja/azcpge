# 0.28 — Le programme de colle

Sadik, 2 oct. 2026 : le programme de colle se fixe **chaque semaine, par le
professeur de la classe**. Il part ensuite :

- vers **les élèves** de la classe ;
- vers **les colleurs de la matière**, dont la modale *Planche* le reçoit
  d'office.

Il se pose dans un écran *Programme de la semaine*, dans la section
*Colles* du LMS, **vers la fin de la semaine qui précède** celle où il
s'applique. Il peut tenir en un titre, ou porter du texte riche ; il reprend
le champ du cahier de textes qui insère des entrées du corpus.

## 1. Tranché (Sadik, 2 oct.)

1. **Qui le pose** : le professeur de la matière dans la classe — celui de
   l'affectation (classe, matière, année). Rien de nouveau à désigner.
2. **Dans la *Planche***, le programme est **en lecture seule** : c'est
   celui du professeur, pour toutes les colles de la matière cette
   semaine-là. Le colleur ne l'écrit plus.
3. **Trois envois** :
   - un **rappel au professeur**, en fin de semaine, si le programme de la
     semaine suivante manque ;
   - un **avis aux élèves** de la classe à la publication ;
   - un **avis aux colleurs** de la matière à la publication et à chaque
     modification.

## 2. Ce qui existe (lu le 2 oct.)

- **`colles_programmes`** (0.22, lot 6) : un programme par **créneau** et
  semaine, en texte (2 000 signes), écrit par le colleur dans la *Planche*.
  Les PDF des planches (aperçu, planches du groupe) l'impriment en en-tête.
- **Le champ de notions** du cahier (`ChampDeNotions`, 0.25.1) : des
  entrées du corpus officiel (chapitre, paragraphe, notion), ou du texte
  libre ; stockées en `jsonb` (`NotionDuCahier[]`).
- **L'éditeur** du cahier (`EditeurDeTexte`) : riche ou Markdown, le JSON
  de l'éditeur stocké tel qu'écrit.
- **Les avis** : un courrier du socle, l'auteur en destinataire, les autres
  en copie cachée — le porteur de notification (0.04.2), comme les avis de
  publication.
- **Les tâches du soir** : `/api/taches/[tache]`, lancées par la machine
  (`tache-du-socle.sh`), au nom de `sisadmin@` — le rappel du cahier en est
  le modèle.

## 3. Le modèle

Une table **`colles_programmes_semaine`** (migration 0094, additive) :

| colonne | |
| --- | --- |
| `classe_id`, `matiere_id`, `semaine` | la clé ; `semaine` est le lundi, jour mural |
| `notions` | `jsonb`, la forme du cahier : le titre, ou les entrées du corpus |
| `mode`, `details` | le texte riche facultatif, tel qu'écrit (`riche` ou `markdown`) |
| `auteur`, `publie_le`, `modifie_le` | qui, et quand — des instants |

Pas de brouillon : *Publier* rend le programme visible et part en avis ;
une modification republie. Le contenu stocké est ce que le professeur a
écrit, rien d'autre (AGENTS.md, *Données et présentation*) ; la ligne
d'en-tête des PDF s'en **calcule** (les notions, jointes).

**`colles_programmes` ne s'écrit plus.** Elle n'est pas retirée dans ce
chantier : sa lecture reste le repli d'une *Planche* sans programme de la
semaine (les semaines déjà passées). Son retrait est une migration
destructive, à part, plus tard.

## 4. Les écrans

- **Programme de la semaine** (LMS › *Colles*), pour qui a une affectation
  dans une classe qui a des colles de sa matière. La semaine visée par
  défaut : la **suivante** ; flèches de semaine ; un choix de classe et de
  matière s'il en tient plusieurs. Les notions dessus (le champ du cahier),
  le texte riche dessous, *Publier*.
- **La *Planche*** : le champ *Programme* devient l'affichage du programme
  de la semaine — notions et texte, en lecture.
- **L'élève**, dans *Mes colles* : le programme de chaque matière pour la
  semaine affichée.

## 5. Les envois

- **Avis aux élèves** à la première publication ; **avis aux colleurs** de
  la matière (les colleurs des créneaux du colloscope de la classe, pour
  cette matière) à la publication et à chaque modification.
- **Rappel** : le **vendredi soir**, à l'heure du rappel du cahier, au
  professeur dont la classe a une semaine de colle la semaine suivante et
  aucun programme posé pour elle. Une fois par semaine et par (classe,
  matière).

## 6. Les lots

| lot | ce qui se montre |
| --- | --- |
| 0 — le plan | ce document |
| 1 — le modèle | migration 0094 ; lecture et écriture, limitées au professeur de l'affectation |
| 2 — l'écran du professeur | *Programme de la semaine* : notions, texte riche, *Publier* |
| 3 — la planche | le programme de la semaine, en lecture, dans la modale et dans les PDF |
| 4 — l'élève | le programme dans *Mes colles* |
| 5 — les avis | élèves à la publication ; colleurs à la publication et à la modification |
| 6 — le rappel | la tâche du vendredi soir |
| 7 — recette | téléphone et poste ; un professeur, un colleur, un élève |

## 7. Recette de l'agent (2 oct., en ligne)

Migration 0094 passée (sauvegarde
`sis-sauvegardes:avant-migration-2026-10-02T21-33-51Z.sql`), puis la bascule.

**La logique, sur la base réelle, en transaction annulée** — le professeur
de MP2 en mathématiques : ses cours de colle (MP2 · Mathématiques) ;
première publication puis mise à jour ; l'en-tête de la planche d'une colle
de la semaine (« Séries entières ; Rayon de convergence ») ; un élève de
MP2 voit le programme sous sa colle de maths, pas sous les autres ; l'avis
partirait à 29 élèves et aux deux autres colleurs, l'auteur écarté. Aucune
ligne ne reste.

**Les écrans, téléphone émulé (iPhone 13) et poste** — un compte jetable
`tutor` (détruit, recompté), les réponses de l'API simulées sur les vrais
composants : semaine suivante par défaut ; *Publier* fermé sans titre ;
une entrée du corpus garde sa référence ; *Mettre à jour* attend un
changement ; le programme sous la colle de l'élève ; la planche le montre
en lecture, sans champ pour l'écrire ; rien ne déborde.

**Le rappel, à blanc** (vendredi 2 oct., 21 h 43 UTC) : semaine du 05/10,
69 cours, 41 sans programme, 22 professeurs — rien n'est parti. **La ligne
de crontab n'est pas posée** : posée ce soir, elle aurait écrit à 22
professeurs, la plupart pas encore invités, au sujet d'un écran qu'ils
n'ont jamais vu. Elle attend le mot de Sadik :

    */15 * * * 5,6 /opt/azcpge/scripts/tache-du-socle.sh rappel-programme --pour-de-vrai >> /tmp/rappel-programme.log 2>&1

Reste : une vraie publication par Sadik (MP2, mathématiques) — l'avis reçu
par un élève et par un colleur — et la ligne de crontab.

## Clôture

**Clos le 7 nov. 2026.** Ce qui restait (« une vraie publication par Sadik (avis reçu par un élève et un colleur) ; la ligne de crontab du rappel ») : le rappel du programme, et sa ligne de crontab, sont retirés depuis le 7 oct. : *Mes tâches* porte l'échéance (0.29.2, `43c6fbde7`) ; la publication réelle était une recette, levée par Sadik.
