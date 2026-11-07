# 0.13.1 — La saisie des notes, sur le chemin commun

Une suite directe de 0.13 (`prd/README.md`) : l'écran *Saisie des notes*
passe au chemin commun des imports. **Saisir à la main et importer un
fichier aboutissent au même écran**, avec les mêmes cartes et les mêmes
données ; un seul bouton écrit.

Préalable : l'amendement de 0.13 (lot 7) — les champs s'éditent dans la
carte, sans fenêtre.

## 1. Ce qui existe

Un devoir **naît dans l'agenda**, et l'écran le lit ; rien ne s'y crée. Pour
chaque devoir, une ligne dépliable porte :

- **le réglage de l'épreuve** : le barème — la note globale, « sur combien la
  copie a été notée » — et la fourchette d'arrivée de l'harmonisation, sur 20
  — la note minimale et la note maximale. Les trois partent à la sortie du
  champ, et aucune ne vient de l'agenda ;
- **la feuille** : une case par élève des classes de l'épreuve — une note, ou
  absent —, et son correcteur pris dans une liste fermée ; **chaque case
  s'enregistre aussitôt** ;
- les signalements d'élèves, l'arbitrage, l'appel du DS, l'étendue constatée
  et ce que l'harmonisation en fait.

Rien ne s'importe : trente copies corrigées dans un tableur se recopient une
à une.

## 2. Le devoir, une section

Un devoir se présente comme un **titre de section déroulable** — matière,
jour, classes, copies saisies sur attendues —, et non comme une carte. Sous
le titre :

- **trois champs** : note globale (barème), note minimale et note maximale
  (sur 20) ; ils se renseignent **avec les notes**, par saisie ou par import ;
- **trois boutons** :

| bouton | ce qu'il fait |
| --- | --- |
| **Saisir** | déploie une carte par élève de l'épreuve, pour la saisie à la main ; les notes déjà en base y sont |
| **Importer** | lit un fichier préparé hors de la plateforme, et remplit les mêmes cartes |
| **Enregistrer** | écrit en base les trois champs et toutes les cartes sans erreur |

Ce qui ne relève pas de la saisie reste dans la section, tel qu'aujourd'hui :
appel du DS, signalements, arbitrage, étendue et harmonisation. La feuille
qui les porte passe **en lecture** : on n'y saisit plus, on y lit rangs,
notes sur 20 et signalements.

**Qui saisit** : l'action `notes:saisir` du RBAC — la direction et
l'administration. Le professeur, lui, signale et rectifie (chantier 0.04,
règles 1 et 2) ; rien ne change pour lui.

## 3. Les cartes d'une épreuve

Une carte par élève, **dépliée d'office** — cinq champs courts tiennent sur
une ligne, et l'on saisit trente notes d'affilée :

| champ | genre | ce qu'il porte |
| --- | --- | --- |
| ID | identification | le code d'inscription de l'élève (0.13, lot 6) |
| NOM | identification | le nom |
| PRÉNOM | identification | le prénom |
| NOTE | donnée | un nombre, de 0 au barème ; ou `abs` pour une copie non rendue |
| CORRECTEUR | donnée | un nom de la liste fermée des correcteurs de l'épreuve |

**Le nom et le prénom sont deux colonnes**, comme à l'import des Inscriptions
(Sadik, 24 sept.) : la base les tient séparés, avec leur casse — `NOM`,
`Prénom` —, et l'ordre `NOM Prénom` ou `Prénom NOM` ne se pose plus. Seul
l'annuaire Stalwart les réunit, dans son unique champ de nom affiché.

**Par saisie**, les cartes sont celles des élèves de l'épreuve, toutes classes
confondues — l'harmonisation porte sur l'épreuve entière. **Par import**, le
fichier les remplit : chaque ligne retrouve son élève par l'ID — les 192
élèves inscrits portent leur code depuis le 24 sept. —, sinon par le nom et
le prénom, **parmi les élèves de l'épreuve seulement**. Au bout, l'écran contient
les mêmes cartes.

**Contrôles**, chacun marqué sur le champ :

- un élève introuvable dans l'épreuve, ou deux lignes pour le même élève ;
- une note hors de 0 à barème, ou qui n'est pas un nombre ;
- un correcteur hors de la liste fermée ;

**Les règles de 0.13 valent** : une cellule vide n'efface rien — un fichier
qui ne porte que dix notes laisse les vingt autres telles qu'elles sont ;
les lignes en erreur restent à l'écran, en couleur, jusqu'à correction.

## 4. Enregistrer

**Un seul geste écrit** : les trois champs de l'épreuve, puis toutes les
cartes sans erreur, en une transaction. Les cartes en erreur restent. La
trace nomme qui a saisi, combien de copies, et par quel chemin — saisie ou
import.

C'est un changement d'usage : aujourd'hui chaque case s'enregistre seule. Ici
rien ne part tant qu'on n'a pas enregistré, pour que trente notes saisies ou
importées s'écrivent ensemble, vérifiées ensemble.

## 5. Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — l'action d'import des notes | déclaration ID, NOM, PRÉNOM, NOTE, CORRECTEUR ; vérification et écriture au serveur, sur les élèves de l'épreuve ; éprouvées à part |
| 2 — la section | le titre déroulable, les trois champs, les trois boutons, les cartes par saisie et par import |
| 3 — recette | une épreuve saisie à la main, une autre importée d'un fichier, une ligne hors de l'épreuve, une note hors barème ; téléphone et poste |

## 6. Tranché

Le 24 sept., par Sadik : NOM et PRÉNOM en deux colonnes ; l'ID est le code
d'inscription ; `abs` pour l'absence ; l'enregistrement est **une action
globale et volontaire** — il évite les allers-retours vers la base pendant
qu'on corrige.

## Clôture

**Clos le 7 nov. 2026, sans recette.** Ce qui restait (« la section vue à l'écran, poste et téléphone, sur un compte de la direction ») était une recette ; Sadik la lève : le code est en ligne depuis, et l'usage en tient lieu.
